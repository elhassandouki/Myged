<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Comment;
use App\Models\Document;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/**
 * Commentaires sur les documents : lisibles par toute personne qui voit le document,
 * modifiables par leur auteur, supprimables par l'auteur, le propriétaire du document
 * ou un utilisateur ayant documents.view-all.
 */
class CommentController extends Controller
{
    /** GET /api/comments?document_id= */
    public function index(Request $request)
    {
        Gate::authorize('viewAny', Document::class);

        $comments = Comment::query()
            ->whereIn('document_id', Document::query()->visibleTo($request->user())->select('documents.id'))
            ->when($request->filled('document_id'), fn ($q) => $q->where('document_id', $request->integer('document_id')))
            ->with(['author:id,name', 'document:id,reference,title,user_id'])
            ->latest()
            ->paginate($request->integer('per_page', 50));

        return response()->json($comments);
    }

    /** POST /api/comments { document_id, body } */
    public function store(Request $request)
    {
        $data = $request->validate([
            'document_id' => ['required', 'integer', 'exists:documents,id'],
            'body' => ['required', 'string', 'max:5000'],
        ]);

        $document = Document::findOrFail($data['document_id']);
        Gate::authorize('view', $document);

        $comment = $document->comments()->create([
            'user_id' => $request->user()->id,
            'body' => $data['body'],
        ]);

        ActivityLog::record('comment.created', $document);

        return response()->json($comment->load(['author:id,name', 'document:id,reference,title,user_id']), 201);
    }

    /** PUT /api/comments/{comment} { body } */
    public function update(Request $request, Comment $comment)
    {
        abort_unless($comment->user_id === $request->user()->id, 403, 'Seul l\'auteur peut modifier ce commentaire.');

        $data = $request->validate(['body' => ['required', 'string', 'max:5000']]);
        $comment->update($data);

        return response()->json($comment->fresh(['author:id,name', 'document:id,reference,title,user_id']));
    }

    /** DELETE /api/comments/{comment} */
    public function destroy(Request $request, Comment $comment)
    {
        $user = $request->user();
        $document = $comment->document()->withTrashed()->first();

        abort_unless(
            $comment->user_id === $user->id
                || $document?->user_id === $user->id
                || $user->can('documents.view-all'),
            403
        );

        $comment->delete();
        ActivityLog::record('comment.deleted', $document);

        return response()->noContent();
    }
}
