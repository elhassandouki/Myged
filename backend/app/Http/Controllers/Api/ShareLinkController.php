<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\ShareLink;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/**
 * Liens publics (RG18). La création reste dans ShareController::createLink
 * (POST /api/documents/{document}/links) ; ici : liste, modification, suppression.
 */
class ShareLinkController extends Controller
{
    /** GET /api/share-links?document_id= */
    public function index(Request $request)
    {
        $user = $request->user();

        $links = ShareLink::query()
            ->with(['document:id,reference,title', 'creator:id,name'])
            ->when(! $user->can('documents.view-all'), fn ($q) => $q->where('user_id', $user->id))
            ->when($request->filled('document_id'), fn ($q) => $q->where('document_id', $request->integer('document_id')))
            ->latest()
            ->paginate($request->integer('per_page', 50));

        $links->getCollection()->transform(fn (ShareLink $link) => $this->present($link));

        return response()->json($links);
    }

    /** PUT /api/share-links/{shareLink} : activer/désactiver, limites, expiration, mot de passe */
    public function update(Request $request, ShareLink $shareLink)
    {
        Gate::authorize('share', $shareLink->document()->withTrashed()->firstOrFail());

        $data = $request->validate([
            'access_level' => ['sometimes', Rule::in(['view', 'download'])],
            'is_active' => ['sometimes', 'boolean'],
            'expires_at' => ['nullable', 'date'],
            'max_downloads' => ['nullable', 'integer', 'min:1'],
            'password' => ['nullable', 'string', 'min:6'],
            'remove_password' => ['sometimes', 'boolean'],
        ]);

        $attributes = collect($data)->only(['access_level', 'is_active', 'expires_at', 'max_downloads'])->all();
        if (filled($data['password'] ?? null)) {
            $attributes['password'] = $data['password'];          // haché par le cast du modèle
        } elseif ($request->boolean('remove_password')) {
            $attributes['password'] = null;
        }

        $shareLink->update($attributes);
        ActivityLog::record('share_link.updated', $shareLink->document, null, ['link_id' => $shareLink->id]);

        return response()->json($this->present($shareLink->fresh(['document:id,reference,title', 'creator:id,name'])));
    }

    /** DELETE /api/share-links/{shareLink} */
    public function destroy(ShareLink $shareLink)
    {
        Gate::authorize('share', $shareLink->document()->withTrashed()->firstOrFail());

        $shareLink->delete();
        ActivityLog::record('share_link.deleted', $shareLink->document, null, ['link_id' => $shareLink->id]);

        return response()->noContent();
    }

    private function present(ShareLink $link): array
    {
        return [
            ...$link->toArray(),
            'url' => url('/api/public/links/'.$link->token),
            'has_password' => $link->password !== null,
            'is_usable' => $link->isUsable(),
        ];
    }
}
