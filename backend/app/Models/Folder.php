<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use App\Support\FolderStorage;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * Dossier hiérarchique. La colonne `path` (chemin matérialisé, ex. "/1/4/9/")
 * permet de trouver en une requête les ancêtres et les descendants.
 */
class Folder extends Model
{
    use SoftDeletes;

    protected $fillable = ['parent_id', 'user_id', 'department_id', 'name', 'description'];

    /** Répertoire de storage avant un renommage ou un déplacement (non enregistré en base). */
    public ?string $previousStorageDir = null;

    protected static function booted(): void
    {
        // Après insertion : on connaît l'id, on calcule le chemin.
        static::created(function (Folder $folder) {
            $folder->path = ($folder->parent?->path ?? '/').$folder->id.'/';
            $folder->saveQuietly();
        });

        // MYGED : le dossier existe aussi dans storage/app/private/GED/…
        static::created(fn (Folder $folder) => FolderStorage::ensure($folder));

        // Renommage ou déplacement : on retient l'ancien répertoire…
        static::updating(function (Folder $folder) {
            if ($folder->isDirty('name') || $folder->isDirty('parent_id')) {
                $folder->previousStorageDir = FolderStorage::dirForAttributes(
                    $folder->getOriginal('parent_id'),
                    $folder->getOriginal('name'),
                    $folder->id,
                );
            }
        });

        // … et on le déplace une fois l'enregistrement fait.
        static::updated(function (Folder $folder) {
            if ($folder->previousStorageDir !== null) {
                FolderStorage::moveDirectory($folder->previousStorageDir, FolderStorage::dirFor($folder));
                $folder->previousStorageDir = null;
            }
        });

        // Déplacement d'un dossier : on recalcule son chemin et celui de ses descendants.
        static::updating(function (Folder $folder) {
            if (! $folder->isDirty('parent_id')) {
                return;
            }

            $oldPath = $folder->getOriginal('path');
            $newParent = $folder->parent_id ? Folder::find($folder->parent_id) : null;

            if ($newParent && str_starts_with($newParent->path, $oldPath)) {
                throw new InvalidArgumentException('Un dossier ne peut pas être déplacé dans un de ses sous-dossiers.');
            }

            $newPath = ($newParent?->path ?? '/').$folder->id.'/';
            $folder->path = $newPath;

            // CONCAT / SUBSTRING : syntaxe MySQL / MariaDB
            DB::update(
                'UPDATE folders SET path = CONCAT(?, SUBSTRING(path, ?)) WHERE path LIKE ? AND id <> ?',
                [$newPath, strlen($oldPath) + 1, $oldPath.'%', $folder->id]
            );
        });
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(Folder::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(Folder::class, 'parent_id');
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(Document::class);
    }

    public function shares(): HasMany
    {
        return $this->hasMany(Share::class);
    }

    /** Identifiants du dossier et de tous ses ancêtres, ex. [1, 4, 9] */
    public function ancestorIds(): array
    {
        return array_map('intval', array_values(array_filter(explode('/', (string) $this->path))));
    }

    /** Tous les sous-dossiers, à n'importe quelle profondeur */
    public function descendants()
    {
        return Folder::where('path', 'like', $this->path.'%')->whereKeyNot($this->id);
    }
}
