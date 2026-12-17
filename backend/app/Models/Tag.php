<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/**
 * Étiquette. user_id NULL = étiquette par défaut (proposée à tous) ;
 * sinon étiquette personnelle, visible par son seul créateur.
 */
class Tag extends Model
{
    protected $fillable = ['name', 'color', 'user_id'];

    public function documents(): BelongsToMany
    {
        return $this->belongsToMany(Document::class);
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** Étiquettes par défaut + étiquettes personnelles de l'utilisateur. */
    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        return $query->where(fn (Builder $q) => $q
            ->whereNull('tags.user_id')
            ->orWhere('tags.user_id', $user->id));
    }
}
