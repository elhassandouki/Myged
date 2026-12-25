<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Plan de classement (hiérarchique) */
class Category extends Model
{
    protected $fillable = ['parent_id', 'code', 'name', 'description'];

    // MYGED : la durée de conservation n'est plus utilisée ; la colonne reste dans la base
    // (structure inchangée) mais n'est ni modifiable ni envoyée au front.
    protected $hidden = ['retention_months'];

    public function parent(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(Category::class, 'parent_id');
    }

    public function documents(): HasMany
    {
        return $this->hasMany(Document::class);
    }
}
