<?php

namespace App\Models;

use App\Enums\AccessLevel;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use InvalidArgumentException;

/**
 * Partage interne : un document OU un dossier,
 * destiné à un utilisateur OU à un département.
 */
class Share extends Model
{
    protected $fillable = [
        'document_id', 'folder_id', 'shared_by', 'user_id', 'department_id',
        'access_level', 'expires_at',
    ];

    protected function casts(): array
    {
        return [
            'access_level' => AccessLevel::class,
            'expires_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        // Contraintes d'exclusivité (RG16, RG17), aussi présentes en base (CHECK).
        static::saving(function (Share $share) {
            if (is_null($share->document_id) === is_null($share->folder_id)) {
                throw new InvalidArgumentException('Un partage porte soit sur un document, soit sur un dossier.');
            }
            if (is_null($share->user_id) === is_null($share->department_id)) {
                throw new InvalidArgumentException('Un partage vise soit un utilisateur, soit un département.');
            }
        });
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()));
    }

    public function scopeForRecipient(Builder $query, User $user): Builder
    {
        return $query->where(function ($q) use ($user) {
            $q->where('user_id', $user->id);
            if ($user->department_id) {
                $q->orWhere('department_id', $user->department_id);
            }
        });
    }

    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }

    public function folder(): BelongsTo
    {
        return $this->belongsTo(Folder::class);
    }

    public function sharer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'shared_by');
    }

    public function recipient(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }
}
