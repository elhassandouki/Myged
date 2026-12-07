<?php

namespace App\Http\Controllers\Api;

use App\Enums\Confidentiality;
use App\Enums\DocumentStatus;
use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Document;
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

        $documents = Document::query()
            ->when($request->boolean('trashed'), fn ($q) => $q->onlyTrashed())
            ->visibleTo($request->user())
            ->search($request->string('q')->toString())
            ->when($request->filled('folder_id'), fn ($q) => $q->where('folder_id', $request->integer('folder_id')))
            ->when($request->filled('category_id'), fn ($q) => $q->where('category_id', $request->integer('category_id')))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')->toString()))
            ->when($request->filled('tag'), fn ($q) => $q->whereHas('tags', fn ($t) => $t->where('name', $request->string('tag')->toString())))
            ->with(['owner:id,name', 'category:id,name', 'folder:id,name', 'tags:id,name,color', 'latestVersion'])
            ->latest()
            ->paginate(min(max($request->integer('per_page', 20), 1), 100));

        return response()->json($documents);
    }

    /** POST /api/documents (multipart/form-data) */
    public function store(Request $request)
    {
        Gate::authorize('create', Document::class);

        $data = $request->validate([
            'file' => ['required', 'file', 'max:20480', 'mimes:pdf,doc,docx,xls,xlsx,ppt,pptx,odt,txt,csv,png,jpg,jpeg'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'folder_id' => ['nullable', 'exists:folders,id'],
            'category_id' => ['nullable', 'exists:categories,id'],
            'confidentiality' => ['required', Rule::enum(Confidentiality::class)],
            'status' => ['nullable', Rule::in([DocumentStatus::Draft->value, DocumentStatus::Active->value])],
            'document_date' => ['nullable', 'date'],
            'tags' => ['array'],
            'tags.*' => ['exists:tags,id'],
        ]);

        $user = $request->user();

        $document = DB::transaction(function () use ($data, $user, $request) {
            $document = Document::create([
                ...collect($data)->except(['file', 'tags'])->all(),
                'user_id' => $user->id,
                'department_id' => $user->department_id,
                'status' => $data['status'] ?? DocumentStatus::Active->value,
            ]);

            $this->storeVersion($document, $request->file('file'), $user->id, 1, 'Version initiale');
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
            'document' => $document->load(['owner:id,name', 'department:id,name', 'folder', 'category', 'tags', 'versions.uploader:id,name', 'comments.author:id,name']),
            'access_level' => $document->accessLevelFor($user),
            'is_favorite' => $user->favorites()->whereKey($document->id)->exists(),
            // Partages et liens publics : visibles uniquement par ceux qui peuvent partager
            'shares' => $canShare
                ? $document->shares()->with(['sharer:id,name', 'recipient:id,name', 'department:id,name'])->latest()->get()
                : [],
            'share_links' => $canShare
                ? $document->shareLinks()->latest()->get()->map(fn ($link) => [
                    ...$link->toArray(),
                    'url' => url('/api/public/links/'.$link->token),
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

        return Storage::disk('local')->download($version->file_path, $version->original_name);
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

        return Storage::disk('local')->response($version->file_path, $version->original_name);
    }

    /** POST /api/documents/{document}/versions : nouvelle version du fichier */
    public function newVersion(Request $request, Document $document)
    {
        Gate::authorize('update', $document);

        $data = $request->validate([
            'file' => ['required', 'file', 'max:20480'],
            'change_note' => ['nullable', 'string', 'max:500'],
        ]);

        $version = DB::transaction(function () use ($document, $request, $data) {
            $next = (int) $document->versions()->lockForUpdate()->max('version_number') + 1;

            return $this->storeVersion($document, $request->file('file'), $request->user()->id, $next, $data['change_note'] ?? null);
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
            'tags.*' => ['exists:tags,id'],
        ]);

        $document->update(collect($data)->except('tags')->all());
        if (array_key_exists('tags', $data)) {
            $document->tags()->sync($data['tags']);
        }

        ActivityLog::record('document.updated', $document, null, ['changes' => array_keys($document->getChanges())]);

        return response()->json($document->fresh(['tags', 'latestVersion']));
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

    private function storeVersion(Document $document, UploadedFile $file, int $userId, int $number, ?string $note)
    {
        $extension = strtolower($file->getClientOriginalExtension());

        // Disque "local" = storage/app/private : jamais accessible par URL directe.
        $path = $file->storeAs('documents/'.now()->format('Y/m'), Str::uuid().'.'.$extension, 'local');

        return $document->versions()->create([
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
    }
}
