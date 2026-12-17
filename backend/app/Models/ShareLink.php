<?php

namespace App\Models;

use App\Enums\AccessLevel;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/** Lien public vers un document, pour une personne sans compte (RG18) */
class ShareLink extends Model
{
    protected $fillable = [
        'document_id', 'user_id', 'password', 'access_level',
        'expires_at', 'max_downloads', 'is_active',
    ];

    protected $hidden = ['password'];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'access_level' => AccessLevel::class,
            'expires_at' => 'datetime',
            'is_active' => 'boolean',
            'max_downloads' => 'integer',
            'download_count' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::creating(fn (ShareLink $link) => $link->token ??= Str::random(64));
    }

    public function isUsable(): bool
    {
        return $this->is_active
            && ($this->expires_at === null || $this->expires_at->isFuture())
            && ($this->max_downloads === null || $this->download_count < $this->max_downloads);
    }

    /** Adresse de la page publique du frontend (saisie du mot de passe, aperçu, téléchargement). */
    public function publicUrl(): string
    {
        return rtrim((string) config('myged.frontend_url'), '/').'/l/'.$this->token;
    }

    /** Raison pour laquelle le lien ne peut plus servir (null = utilisable). */
    public function unavailableReason(): ?string
    {
        return match (true) {
            ! $this->is_active => 'disabled',
            $this->expires_at !== null && ! $this->expires_at->isFuture() => 'expired',
            $this->max_downloads !== null && $this->download_count >= $this->max_downloads => 'limit_reached',
            default => null,
        };
    }

    public function checkPassword(?string $plain): bool
    {
        return $this->password === null || ($plain !== null && Hash::check($plain, $this->password));
    }

    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
