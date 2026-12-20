<?php

namespace App\Models;

use App\Support\FolderStorage;
use App\Enums\AccessLevel;
use App\Enums\Confidentiality;
use App\Enums\DocumentStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Str;

class Document extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'title', 'description', 'folder_id', 'category_id', 'user_id', 'department_id',
        'status', 'confidentiality', 'document_date', 'archived_at', 'retention_until', 'content_text',
    ];

    // Le texte extrait peut être très long : on ne l'envoie pas au front.
    protected $hidden = ['content_text'];

    protected function casts(): array
    {
        return [
            'status' => DocumentStatus::class,
            'confidentiality' => Confidentiality::class,
            'document_date' => 'date',
            'archived_at' => 'datetime',
            'retention_until' => 'date',
        ];
    }

    protected static function booted(): void
    {
        // MYGED : document changé de dossier → ses fichiers suivent dans storage
        static::updated(function (Document $document) {
            if ($document->wasChanged('folder_id')) {
                FolderStorage::relocateDocument($document);
            }
        });

        // Référence lisible et unique : DOC-2026-000123 (basée sur l'id).
        static::creating(function (Document $document) {
            $document->reference ??= 'TMP-'.Str::upper(Str::random(20));
        });

        static::created(function (Document $document) {
            if (str_starts_with($document->reference, 'TMP-')) {
                $document->reference = sprintf('DOC-%d-%06d', $document->created_at->year, $document->id);
                $document->saveQuietly();
            }
        });
    }

    // ------------------------------------------------------------------
    // Relations
    // ------------------------------------------------------------------
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function folder(): BelongsTo
    {
        return $this->belongsTo(Folder::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function versions(): HasMany
    {
        return $this->hasMany(DocumentVersion::class)->orderByDesc('version_number');
    }

    /** Version courante = plus grand numéro de version (RG10) */
    public function latestVersion(): HasOne
    {
        return $this->hasOne(DocumentVersion::class)->latestOfMany('version_number');
    }

    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(Tag::class);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class)->latest();
    }

    public function shares(): HasMany
    {
        return $this->hasMany(Share::class);
    }

    public function shareLinks(): HasMany
    {
        return $this->hasMany(ShareLink::class);
    }

    public function accessRequests(): HasMany
    {
        return $this->hasMany(AccessRequest::class);
    }

    public function favoritedBy(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'favorites')->withTimestamps();
    }

    // ------------------------------------------------------------------
    // Droits d'accès (RG15 à RG17)
    // ------------------------------------------------------------------

    /**
     * Ne garde que les documents que $user a le droit de voir.
     * Usage : Document::visibleTo($request->user())->paginate();
     */
    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        if ($user->can('documents.view-all')) {
            return $query;
        }

        // Partage destiné à l'utilisateur OU à son département.
        // Attention : ne jamais comparer department_id à NULL (cela donnerait accès à tout).
        $forRecipient = function ($q) use ($user) {
            $q->where('shares.user_id', $user->id);
            if ($user->department_id) {
                $q->orWhere('shares.department_id', $user->department_id);
            }
        };
        $notExpired = fn ($q) => $q->whereNull('shares.expires_at')->orWhere('shares.expires_at', '>', now());

        return $query
            // Un brouillon n'est visible que par son propriétaire
            ->where(fn (Builder $q) => $q
                ->where('documents.status', '!=', DocumentStatus::Draft->value)
                ->orWhere('documents.user_id', $user->id))
            ->where(function (Builder $q) use ($user, $forRecipient, $notExpired) {
                $q->where('documents.user_id', $user->id)
                    ->orWhere('documents.confidentiality', Confidentiality::Public->value);

                if ($user->department_id) {
                    $q->orWhere(fn (Builder $q) => $q
                        ->where('documents.confidentiality', Confidentiality::Internal->value)
                        ->where('documents.department_id', $user->department_id));
                }

                // Partage direct du document
                $q->orWhereExists(fn (QueryBuilder $sub) => $sub
                    ->selectRaw('1')->from('shares')
                    ->whereColumn('shares.document_id', 'documents.id')
                    ->where($forRecipient)
                    ->where($notExpired));

                // Partage d'un dossier parent (à n'importe quel niveau)
                $q->orWhereExists(fn (QueryBuilder $sub) => $sub
                    ->selectRaw('1')->from('shares')
                    ->join('folders as shared_folder', 'shared_folder.id', '=', 'shares.folder_id')
                    ->join('folders as doc_folder', 'doc_folder.id', '=', 'documents.folder_id')
                    ->whereRaw("doc_folder.path LIKE CONCAT(shared_folder.path, '%')")
                    ->where($forRecipient)
                    ->where($notExpired));
            });
    }

    /**
     * Niveau d'accès effectif de $user sur ce document (null = aucun accès).
     * Utilisé par DocumentPolicy.
     */
    public function accessLevelFor(User $user): ?AccessLevel
    {
        if ($this->user_id === $user->id || $user->can('documents.view-all')) {
            return AccessLevel::Edit;
        }

        if ($this->status === DocumentStatus::Draft) {
            return null;
        }

        $levels = collect();

        $sameDepartment = $user->department_id && $this->department_id === $user->department_id;
        if ($this->confidentiality === Confidentiality::Public
            || ($this->confidentiality === Confidentiality::Internal && $sameDepartment)) {
            $levels->push(AccessLevel::Download);
        }

        $folderIds = $this->folder?->ancestorIds() ?? [];

        Share::query()
            ->active()
            ->forRecipient($user)
            ->where(fn ($q) => $q->where('document_id', $this->id)->orWhereIn('folder_id', $folderIds))
            ->get(['access_level'])
            ->each(fn (Share $share) => $levels->push($share->access_level));

        return $levels->sortByDesc(fn (AccessLevel $level) => $level->rank())->first();
    }

    // ------------------------------------------------------------------
    // Recherche et archivage
    // ------------------------------------------------------------------

    /** Recherche plein texte (MySQL) : Document::search('facture')->get() */
    /**
     * Recherche : référence ou titre (même partiels), description et contenu
     * (index plein texte MySQL), et étiquettes visibles par l'utilisateur.
     */
    public function scopeSearch(Builder $query, ?string $terms, ?User $user = null): Builder
    {
        $terms = trim((string) $terms);
        if ($terms === '') {
            return $query;
        }

        $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $terms).'%';
        $fullText = in_array($query->getConnection()->getDriverName(), ['mysql', 'mariadb'], true);

        return $query->where(function (Builder $q) use ($terms, $like, $fullText, $user) {
            $q->where('documents.reference', 'like', $like)
                ->orWhere('documents.title', 'like', $like)
                ->orWhereHas('tags', function (Builder $t) use ($like, $user) {
                    $t->where('tags.name', 'like', $like);
                    if ($user) {
                        $t->visibleTo($user);
                    } else {
                        $t->whereNull('tags.user_id');
                    }
                });

            if ($fullText) {
                $q->orWhereFullText(['documents.title', 'documents.description', 'documents.content_text'], $terms);
            } else {
                $q->orWhere('documents.description', 'like', $like)
                    ->orWhere('documents.content_text', 'like', $like);
            }
        });
    }

    /** Archive le document et calcule la fin de conservation (RG13) */
    public function archive(): void
    {
        $months = $this->category?->retention_months;

        $this->forceFill([
            'status' => DocumentStatus::Archived,
            'archived_at' => now(),
            'retention_until' => $months ? now()->addMonths($months)->toDateString() : null,
        ])->save();
    }
}
