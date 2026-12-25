<?php

namespace App\Http\Controllers\Api;

use App\Enums\Confidentiality;
use App\Enums\DocumentStatus;
use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Document;
use App\Support\ListFilters;
use App\Support\FolderStorage;
use App\Support\ImageTextExtractor;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class DocumentController extends Controller
{
    /** GET /api/documents?q=facture&folder_id=3&category_id=2&tag=urgent&status=active */
    public function index(Request $request)
    {
        Gate::authorize('viewAny', Document::class);
        $user = $request->user();

        $documents = Document::query()
            ->when($request->boolean('trashed'), fn ($q) => $q->onlyTrashed())
            ->visibleTo($request->user())
            ->search($request->string('q')->toString(), $request->user())
            ->when($request->filled('folder_id'), fn ($q) => $q->where('folder_id', $request->integer('folder_id')))
            ->when($request->filled('category_id'), fn ($q) => $q->where('category_id', $request->integer('category_id')))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')->toString()))
            ->when($request->filled('tag_id'), fn ($q) => $q->whereHas('tags', fn ($t) => $t->whereKey($request->integer('tag_id'))->visibleTo($user)))
            ->when($request->filled('tag'), fn ($q) => $q->whereHas('tags', fn ($t) => $t->where('name', $request->string('tag')->toString())->visibleTo($user)))
            // Plusieurs étiquettes : tag_ids=3,7 ; tag_match=any (au moins une) ou all (toutes, par défaut)
            ->when($request->filled('tag_ids'), function ($q) use ($request, $user) {
                $ids = collect(explode(',', (string) $request->query('tag_ids')))
                    ->map(fn ($id) => (int) $id)->filter()->unique()->values();
                if ($ids->isEmpty()) {
                    return;
                }
                if ($request->query('tag_match') === 'any') {
                    $q->whereHas('tags', fn ($t) => $t->whereIn('tags.id', $ids)->visibleTo($user));
                } else {
                    foreach ($ids as $id) {
                        $q->whereHas('tags', fn ($t) => $t->whereKey($id)->visibleTo($user));
                    }
                }
            })
            // Type de fichier (version courante) et période de dépôt : voir App\Support\ListFilters
            ->when(ListFilters::extensions($request), fn ($q, $extensions) => $q->whereHas('latestVersion', fn ($v) => $v->whereIn('extension', $extensions)))
            ->tap(fn ($q) => ListFilters::applyPeriod($q, $request, 'documents.created_at'))
            ->with(['owner:id,name', 'category:id,name', 'folder:id,name', 'tags' => $this->visibleTags($user), 'latestVersion'])
            ->latest()
            ->paginate(min(max($request->integer('per_page', 20), 1), 100));

        // Droits réels de l'utilisateur sur chaque document (partage en lecture,
        // téléchargement ou modification) : le front affiche les boutons en conséquence.
        $documents->through(fn (Document $document) => [
            ...$document->toArray(),
            'access_level' => $document->accessLevelFor($user),
            'can' => [
                'download' => $user->can('download', $document),
                'update' => $user->can('update', $document),
                'delete' => $user->can('delete', $document),
                'share' => $user->can('share', $document),
            ],
        ]);

        return response()->json($documents);
    }

    /** POST /api/documents (multipart/form-data) */
    public function store(Request $request)
    {
        Gate::authorize('create', Document::class);

        $data = $request->validate([
            'file' => $this->fileRules(),
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'folder_id' => ['nullable', 'exists:folders,id'],
            'category_id' => ['nullable', 'exists:categories,id'],
            'confidentiality' => ['required', Rule::enum(Confidentiality::class)],
            'status' => ['nullable', Rule::in([DocumentStatus::Draft->value, DocumentStatus::Active->value])],
            'document_date' => ['nullable', 'date'],
            'tags' => ['array'],
            'tags.*' => ['integer', $this->visibleTagRule($request)],
        ], $this->uploadMessages());

        $user = $request->user();
        $contentText = app(ImageTextExtractor::class)->extract(
            $request->file('file')->getRealPath(),
            $request->file('file')->getMimeType(),
            $request->file('file')->getClientOriginalExtension(),
        );

        $document = DB::transaction(function () use ($data, $user, $request, $contentText) {
            $document = Document::create([
                ...collect($data)->except(['file', 'tags'])->all(),
                'user_id' => $user->id,
                'department_id' => $user->department_id,
                'status' => $data['status'] ?? DocumentStatus::Active->value,
            ]);

            $this->storeVersion($document, $request->file('file'), $user->id, 1, 'Version initiale', $contentText);
            $document->tags()->sync($data['tags'] ?? []);

            return $document;
        });

        ActivityLog::record('document.created', $document, $document->title);

        return response()->json($document->load(['latestVersion', 'tags']), 201);
    }

    /** GET /api/documents/{document} */
    public function show(Request $request, Document $document)
    {
        Gate::authorize('view', $document);

        ActivityLog::record('document.viewed', $document);

        $user = $request->user();
        $canShare = $user->can('share', $document);

        return response()->json([
            'document' => $document->load([
                'owner:id,name', 'department:id,name', 'folder', 'category',
                'tags' => $this->visibleTags($user),
                'versions.uploader:id,name',
            ])->setRelation('comments', $document->comments()
                ->whereNull('parent_id')
                ->with(['author:id,name', 'replies.author:id,name'])
                ->oldest()
                ->get()),
            'access_level' => $document->accessLevelFor($user),
            'is_favorite' => $user->favorites()->whereKey($document->id)->exists(),
            // Partages et liens publics : visibles uniquement par ceux qui peuvent partager
            'shares' => $canShare
                ? $document->shares()->with(['sharer:id,name', 'recipient:id,name', 'department:id,name'])->latest()->get()
                : [],
            'share_links' => $canShare
                ? $document->shareLinks()->latest()->get()->map(fn ($link) => [
                    ...$link->toArray(),
                    'url' => $link->publicUrl(),
                    'has_password' => $link->password !== null,
                    'is_usable' => $link->isUsable(),
                ])
                : [],
            'can' => [
                'view' => true,
                'download' => $user->can('download', $document),
                'update' => $user->can('update', $document),
                'delete' => $user->can('delete', $document),
                'share' => $canShare,
                'archive' => $user->can('archive', $document) && $document->status !== DocumentStatus::Archived,
            ],
        ]);
    }

    /** GET /api/documents/{document}/download?version=2 */
    public function download(Request $request, Document $document)
    {
        Gate::authorize('download', $document);

        $version = $request->filled('version')
            ? $document->versions()->where('version_number', $request->integer('version'))->firstOrFail()
            : $document->latestVersion;

        ActivityLog::record('document.downloaded', $document, null, ['version' => $version->version_number]);

        return self::fileResponse($version, forceDownload: true);
    }

    /**
     * GET /api/documents/{document}/preview?version=2
     * Affichage en ligne (navigateur) : le niveau « view » suffit, comme pour les liens publics.
     */
    public function preview(Request $request, Document $document)
    {
        Gate::authorize('view', $document);

        $version = $request->filled('version')
            ? $document->versions()->where('version_number', $request->integer('version'))->firstOrFail()
            : $document->latestVersion;

        abort_unless($version, 404, 'Aucun fichier pour ce document.');
        ActivityLog::record('document.previewed', $document, null, ['version' => $version->version_number]);

        return self::fileResponse($version);
    }

    /**
     * Affiche en ligne les seuls types sûrs (PDF, images, texte) ; tout autre type
     * est téléchargé. Les en-têtes empêchent le navigateur d'exécuter le fichier.
     */
    public static function fileResponse($version, bool $forceDownload = false)
    {
        $mime = $version->mime_type ?: 'application/octet-stream';
        $inline = ! $forceDownload && in_array($mime, config('myged.inline_mimes', []), true);
        $headers = [
            'Content-Type' => $mime,
            'X-Content-Type-Options' => 'nosniff',
            'Content-Security-Policy' => 'sandbox',
        ];

        abort_unless(Storage::disk('local')->exists($version->file_path), 404, 'Le fichier est introuvable sur le serveur.');

        return $inline
            ? Storage::disk('local')->response($version->file_path, $version->original_name, $headers)
            : Storage::disk('local')->download($version->file_path, $version->original_name, $headers);
    }

    /** POST /api/documents/{document}/versions : nouvelle version du fichier */
    public function newVersion(Request $request, Document $document)
    {
        Gate::authorize('update', $document);

        $data = $request->validate([
            'file' => $this->fileRules(),
            'change_note' => ['nullable', 'string', 'max:500'],
        ], $this->uploadMessages());

        $contentText = app(ImageTextExtractor::class)->extract(
            $request->file('file')->getRealPath(),
            $request->file('file')->getMimeType(),
            $request->file('file')->getClientOriginalExtension(),
        );

        $version = DB::transaction(function () use ($document, $request, $data, $contentText) {
            $next = (int) $document->versions()->lockForUpdate()->max('version_number') + 1;

            return $this->storeVersion($document, $request->file('file'), $request->user()->id, $next, $data['change_note'] ?? null, $contentText);
        });

        ActivityLog::record('document.version_uploaded', $document, null, ['version' => $version->version_number]);

        return response()->json($version, 201);
    }

    /** PUT /api/documents/{document} : métadonnées */
    public function update(Request $request, Document $document)
    {
        Gate::authorize('update', $document);

        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'folder_id' => ['nullable', 'exists:folders,id'],
            'category_id' => ['nullable', 'exists:categories,id'],
            'confidentiality' => ['sometimes', Rule::enum(Confidentiality::class)],
            // Publication d'un brouillon (draft -> active) ; l'archivage passe par /archive
            'status' => ['sometimes', Rule::in([DocumentStatus::Draft->value, DocumentStatus::Active->value])],
            'document_date' => ['nullable', 'date'],
            'tags' => ['sometimes', 'array'],
            'tags.*' => ['integer', $this->visibleTagRule($request)],
        ]);

        $document->update(collect($data)->except('tags')->all());
        if (array_key_exists('tags', $data)) {
            // Les étiquettes personnelles des autres utilisateurs restent en place :
            // on ne remplace que celles que l'utilisateur courant peut voir.
            $hidden = $document->tags()
                ->whereNotNull('tags.user_id')
                ->where('tags.user_id', '!=', $request->user()->id)
                ->pluck('tags.id')
                ->all();
            $document->tags()->sync([...$data['tags'], ...$hidden]);
        }

        ActivityLog::record('document.updated', $document, null, ['changes' => array_keys($document->getChanges())]);

        return response()->json($document->fresh(['tags' => $this->visibleTags($request->user()), 'latestVersion']));
    }

    /** DELETE /api/documents/{document} : mise à la corbeille */
    public function destroy(Document $document)
    {
        Gate::authorize('delete', $document);

        $document->delete();
        ActivityLog::record('document.deleted', $document);

        return response()->noContent();
    }

    /** POST /api/documents/{id}/restore */
    public function restore(int $id)
    {
        $document = Document::onlyTrashed()->findOrFail($id);
        Gate::authorize('restore', $document);

        $document->restore();
        ActivityLog::record('document.restored', $document);

        return response()->json($document);
    }

    /** DELETE /api/documents/{id}/force : suppression définitive depuis la corbeille */
    public function forceDelete(int $id)
    {
        $document = Document::onlyTrashed()->findOrFail($id);
        Gate::authorize('forceDelete', $document);

        DB::transaction(function () use ($document) {
            // Une par une pour déclencher DocumentVersion::deleted (suppression du fichier)
            $document->versions()->get()->each->delete();
            $document->forceDelete();
        });

        ActivityLog::record('document.force_deleted', null, $document->reference);

        return response()->noContent();
    }

    /** POST /api/documents/{document}/archive */
    public function archive(Document $document)
    {
        Gate::authorize('archive', $document);

        $document->archive();
        ActivityLog::record('document.archived', $document);

        return response()->json($document);
    }

    /** Règles communes au premier fichier et aux nouvelles versions. */
    private function fileRules(): array
    {
        return ['required', 'file', 'max:'.config('myged.max_upload_kb'), 'mimes:'.config('myged.allowed_mimes')];
    }

    /**
     * « The file failed to upload » vient presque toujours de PHP (php.ini) :
     * le fichier dépasse upload_max_filesize ou post_max_size. On le dit clairement.
     */
    private function uploadMessages(): array
    {
        $limit = LookupController::uploadMaxBytes();

        return [
            'file.uploaded' => sprintf(
                'Le serveur a refusé le fichier : il dépasse probablement la taille maximale autorisée par PHP (%s). '
                .'Augmentez upload_max_filesize et post_max_size dans php.ini, ou envoyez un fichier plus léger.',
                LookupController::humanSize($limit)
            ),
            'file.max' => 'Le fichier dépasse la taille maximale de '.LookupController::humanSize(config('myged.max_upload_kb') * 1024).'.',
            'file.mimes' => 'Format non accepté. Formats autorisés : '.str_replace(',', ', ', config('myged.allowed_mimes')).'.',
        ];
    }

    /** Étiquette par défaut ou appartenant à l'utilisateur courant. */
    private function visibleTagRule(Request $request): \Illuminate\Validation\Rules\Exists
    {
        return Rule::exists('tags', 'id')->where(fn ($q) => $q
            ->whereNull('user_id')
            ->orWhere('user_id', $request->user()->id));
    }

    /** Chargement des étiquettes limité à celles que l'utilisateur peut voir. */
    private function visibleTags($user): \Closure
    {
        return fn ($q) => $q->visibleTo($user)->select(['tags.id', 'tags.name', 'tags.color', 'tags.user_id']);
    }

    private function storeVersion(Document $document, UploadedFile $file, int $userId, int $number, ?string $note, ?string $contentText = null)
    {
        $extension = strtolower($file->getClientOriginalExtension());

        // Disque "local" = storage/app/private : jamais accessible par URL directe.
        // MYGED : le fichier est rangé dans le répertoire de son dossier
        // (storage/app/private/GED/<dossier>/<REF> - v<n> - <nom>).
        $folder = $document->folder_id ? \App\Models\Folder::withTrashed()->find($document->folder_id) : null;
        $path = $file->storeAs(
            FolderStorage::ensure($folder),
            FolderStorage::fileName($document, $number, $file->getClientOriginalName()),
            'local'
        );

        $version = $document->versions()->create([
            'user_id' => $userId,
            'version_number' => $number,
            'original_name' => $file->getClientOriginalName(),
            'file_path' => $path,
            'mime_type' => $file->getMimeType() ?? 'application/octet-stream',
            'extension' => $extension,
            'size' => $file->getSize(),
            'checksum' => hash_file('sha256', $file->getRealPath()),
            'change_note' => $note,
        ]);

        // MYGED : le texte indexé est toujours celui de la version courante
        // (une nouvelle version sans texte lisible efface l'ancien texte).
        $document->forceFill(['content_text' => $contentText])->save();

        return $version;
    }
}
