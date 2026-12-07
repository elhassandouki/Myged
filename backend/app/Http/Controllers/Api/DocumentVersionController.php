<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\DocumentVersion;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/**
 * Historique des versions (lecture seule, RG10 : une version n'est jamais modifiée).
 * Le dépôt d'une nouvelle version passe par POST /api/documents/{document}/versions
 * et le téléchargement par GET /api/documents/{document}/download?version=N.
 */
class DocumentVersionController extends Controller
{
    /** GET /api/document-versions?document_id=4 */
    public function index(Request $request)
    {
        Gate::authorize('viewAny', Document::class);

        $versions = DocumentVersion::query()
            ->whereIn('document_id', Document::query()->visibleTo($request->user())->select('documents.id'))
            ->when($request->filled('document_id'), fn ($q) => $q->where('document_id', $request->integer('document_id')))
            ->with(['document:id,reference,title', 'uploader:id,name'])
            ->latest()
            ->paginate($request->integer('per_page', 50));

        return response()->json($versions);
    }
}
