<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Document;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/** Favoris de l'utilisateur connecté (table pivot favorites). */
class FavoriteController extends Controller
{
    /** GET /api/favorites */
    public function index(Request $request)
    {
        $user = $request->user();

        $favorites = $user->favorites()
            ->visibleTo($user)
            ->with(['owner:id,name', 'category:id,name', 'latestVersion'])
            ->orderByPivot('created_at', 'desc')
            ->paginate($request->integer('per_page', 50));

        $favorites->getCollection()->transform(fn (Document $document) => [
            'id' => $document->id,
            'document_id' => $document->id,
            'user_id' => $user->id,
            'created_at' => $document->pivot->created_at,
            'document' => $document->makeHidden('pivot'),
        ]);

        return response()->json($favorites);
    }

    /** POST /api/favorites { document_id } */
    public function store(Request $request)
    {
        $data = $request->validate(['document_id' => ['required', 'integer', 'exists:documents,id']]);
        $document = Document::findOrFail($data['document_id']);
        Gate::authorize('view', $document);

        $request->user()->favorites()->syncWithoutDetaching([$document->id]);

        return response()->json(['document_id' => $document->id, 'is_favorite' => true], 201);
    }

    /** DELETE /api/favorites/{document} */
    public function destroy(Request $request, int $document)
    {
        $request->user()->favorites()->detach($document);

        return response()->noContent();
    }
}
