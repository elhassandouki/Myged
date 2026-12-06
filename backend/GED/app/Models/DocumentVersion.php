<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

/** Une version = un fichier physique, jamais modifié après dépôt (RG10) */
class DocumentVersion extends Model
{
    protected $fillable = [
        'document_id', 'user_id', 'version_number', 'original_name', 'file_path',
        'mime_type', 'extension', 'size', 'checksum', 'change_note',
    ];

    protected $hidden = ['file_path'];   // le chemin interne n'est jamais exposé

    protected function casts(): array
    {
        return ['size' => 'integer', 'version_number' => 'integer'];
    }

    protected static function booted(): void
    {
        // Suppression définitive d'une version => suppression du fichier.
        static::deleted(fn (DocumentVersion $version) => Storage::disk('local')->delete($version->file_path));
    }

    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
