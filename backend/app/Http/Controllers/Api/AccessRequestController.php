<?php

namespace App\Http\Controllers\Api;

use App\Enums\AccessLevel;
use App\Enums\AccessRequestStatus;
use App\Enums\Confidentiality;
use App\Enums\DocumentStatus;
use App\Http\Controllers\Controller;
use App\Models\AccessRequest;
use App\Models\ActivityLog;
use App\Models\Document;
use App\Notifications\AccessRequestUpdated;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Demandes d'accès à un document (RG19).
 * Un utilisateur demande un niveau d'accès en saisissant la référence du document
 * (il ne peut pas forcément le voir) ; le propriétaire — ou un archiviste/admin —
 * accepte (création d'un partage via AccessRequest::approve) ou refuse.
 */
class AccessRequestController extends Controller
{
    /**
     * GET /api/access-requests/documents?q=fac
     * Suggestions pour le formulaire de demande d'accès : recherche par référence
     * ou par titre (lettres contenues). Les documents confidentiels auxquels
     * l'utilisateur n'a pas accès ne sortent que sur leur référence exacte, pour ne
     * pas révéler leur titre à tout le monde.
     */
    public function documents(Request $request)
    {
        $user = $request->user();
        $q = trim($request->string('q')->toString());
        if ($q === '') {
            return response()->json([]);
        }

        $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $q).'%';

        $candidates = Document::query()
            ->where('status', '!=', DocumentStatus::Draft->value)
            ->where(fn ($w) => $w->where('reference', 'like', $like)->orWhere('title', 'like', $like))
            ->with('owner:id,name')
            ->orderByRaw('CASE WHEN LOWER(reference) = ? THEN 0 WHEN LOWER(reference) LIKE ? THEN 1 ELSE 2 END', [mb_strtolower($q), mb_strtolower($q).'%'])
            ->orderBy('reference')
            ->limit(40)
            ->get();

        $pending = AccessRequest::where('user_id', $user->id)
            ->where('status', AccessRequestStatus::Pending->value)
            ->pluck('document_id')
            ->all();

        $results = $candidates
            ->map(fn (Document $document) => [$document, $document->accessLevelFor($user)])
            ->filter(fn (array $pair) => $pair[1] !== null
                || $pair[0]->confidentiality !== Confidentiality::Confidential
                || mb_strtolower($pair[0]->reference) === mb_strtolower($q))
            ->take(10)
            ->map(fn (array $pair) => [
                'id' => $pair[0]->id,
                'reference' => $pair[0]->reference,
                'title' => $pair[0]->title,
                'confidentiality' => $pair[0]->confidentiality,
                'owner' => $pair[0]->owner?->name,
                'access_level' => $pair[1],
                'pending' => in_array($pair[0]->id, $pending, true),
            ])
            ->values();

        return response()->json($results);
    }

    /** GET /api/access-requests?scope=mine|to_review&status=pending */
    public function index(Request $request)
    {
        $user = $request->user();
        $scope = $request->string('scope')->toString();
        $reviewable = fn ($q) => $user->can('documents.view-all')
            ? $q
            : $q->whereHas('document', fn ($d) => $d->withTrashed()->where('user_id', $user->id));

        $requests = AccessRequest::query()
            ->with(['document' => fn ($q) => $q->withTrashed()->select('id', 'reference', 'title', 'user_id'), 'requester:id,name', 'processor:id,name'])
            ->when($scope === 'mine', fn ($q) => $q->where('user_id', $user->id))
            ->when($scope === 'to_review', $reviewable)
            ->when(! in_array($scope, ['mine', 'to_review'], true) && ! $user->can('documents.view-all'),
                fn ($q) => $q->where(fn ($q) => $q->where('user_id', $user->id)
                    ->orWhereHas('document', fn ($d) => $d->withTrashed()->where('user_id', $user->id))))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')->toString()))
            ->latest()
            ->paginate($request->integer('per_page', 50));

        $requests->getCollection()->transform(fn (AccessRequest $ar) => [
            ...$ar->toArray(),
            'can_review' => $ar->status === AccessRequestStatus::Pending
                && $ar->document !== null
                && $user->can('share', $ar->document),
        ]);

        return response()->json($requests);
    }

    /** POST /api/access-requests { document_reference | document_id, requested_level, reason } */
    public function store(Request $request)
    {
        $data = $request->validate([
            'document_id' => ['required_without:document_reference', 'nullable', 'integer'],
            'document_reference' => ['required_without:document_id', 'nullable', 'string', 'max:30'],
            'requested_level' => ['required', Rule::enum(AccessLevel::class)],
            'reason' => ['nullable', 'string', 'max:2000'],
        ]);

        $user = $request->user();
        $field = filled($data['document_id'] ?? null) ? 'document_id' : 'document_reference';
        $document = Document::query()
            ->when(filled($data['document_id'] ?? null),
                fn ($q) => $q->whereKey($data['document_id']),
                fn ($q) => $q->where('reference', trim((string) $data['document_reference'])))
            ->first();

        if (! $document) {
            throw ValidationException::withMessages([$field => 'Aucun document ne correspond à cette référence.']);
        }

        $requested = AccessLevel::from($data['requested_level']);
        if ($document->accessLevelFor($user)?->allows($requested)) {
            throw ValidationException::withMessages(['requested_level' => 'Vous disposez déjà de ce niveau d\'accès.']);
        }

        $alreadyPending = AccessRequest::where('document_id', $document->id)
            ->where('user_id', $user->id)
            ->where('status', AccessRequestStatus::Pending->value)
            ->exists();
        if ($alreadyPending) {
            throw ValidationException::withMessages([$field => 'Une demande est déjà en attente pour ce document.']);
        }

        $accessRequest = AccessRequest::create([
            'document_id' => $document->id,
            'user_id' => $user->id,
            'requested_level' => $requested->value,
            'reason' => $data['reason'] ?? null,
        ])->fresh(['document:id,reference,title,user_id', 'requester:id,name']);

        ActivityLog::record('access_request.created', $document);
        $document->owner?->notify(new AccessRequestUpdated($accessRequest, 'created'));

        return response()->json($accessRequest, 201);
    }

    /** POST /api/access-requests/{accessRequest}/approve { response } */
    public function approve(Request $request, AccessRequest $accessRequest)
    {
        $data = $this->authorizeReview($request, $accessRequest);

        $share = $accessRequest->approve($request->user(), $data['response'] ?? null);

        ActivityLog::record('access_request.approved', $accessRequest->document, null, ['share_id' => $share->id]);
        $accessRequest->requester?->notify(new AccessRequestUpdated($accessRequest, 'approved'));

        return response()->json($accessRequest->fresh(['document:id,reference,title,user_id', 'requester:id,name', 'processor:id,name']));
    }

    /** POST /api/access-requests/{accessRequest}/reject { response } */
    public function reject(Request $request, AccessRequest $accessRequest)
    {
        $data = $this->authorizeReview($request, $accessRequest);

        $accessRequest->reject($request->user(), $data['response'] ?? null);

        ActivityLog::record('access_request.rejected', $accessRequest->document);
        $accessRequest->requester?->notify(new AccessRequestUpdated($accessRequest, 'rejected'));

        return response()->json($accessRequest->fresh(['document:id,reference,title,user_id', 'requester:id,name', 'processor:id,name']));
    }

    /** DELETE /api/access-requests/{accessRequest} : le demandeur annule, ou un valideur supprime */
    public function destroy(Request $request, AccessRequest $accessRequest)
    {
        $user = $request->user();
        $document = $accessRequest->document()->withTrashed()->first();

        $isRequester = $accessRequest->user_id === $user->id
            && $accessRequest->status === AccessRequestStatus::Pending;
        abort_unless($isRequester || ($document && $user->can('share', $document)), 403);

        $accessRequest->delete();
        ActivityLog::record('access_request.deleted', $document);

        return response()->noContent();
    }

    private function authorizeReview(Request $request, AccessRequest $accessRequest): array
    {
        Gate::authorize('share', $accessRequest->document()->firstOrFail());
        abort_unless($accessRequest->status === AccessRequestStatus::Pending, 422, 'Cette demande a déjà été traitée.');

        return $request->validate(['response' => ['nullable', 'string', 'max:500']]);
    }
}
