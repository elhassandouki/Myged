<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Tag;
use Illuminate\Http\Request;

/**
 * Étiquettes personnelles. Il n'y a pas d'écran de gestion : l'utilisateur crée
 * une étiquette directement depuis le formulaire d'un document. Elle n'est
 * visible que par lui. Les étiquettes par défaut (user_id NULL) viennent des seeders.
 */
class MyTagController extends Controller
{
    /** GET /api/my-tags : étiquettes par défaut + personnelles */
    public function index(Request $request)
    {
        return response()->json(
            Tag::query()->visibleTo($request->user())->orderBy('name')->get(['id', 'name', 'color', 'user_id'])
        );
    }

    /**
     * POST /api/my-tags { name, color? }
     * Si une étiquette par défaut ou personnelle porte déjà ce nom, elle est réutilisée.
     */
    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:50'],
            'color' => ['nullable', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
        ]);

        $user = $request->user();
        $name = trim(preg_replace('/\s+/', ' ', $data['name']));

        // Comparaison sans tenir compte de la casse ni des majuscules accentuées (À = à),
        // faite en PHP pour donner le même résultat sous MySQL et SQLite.
        $existing = Tag::query()
            ->visibleTo($user)
            ->get()
            ->filter(fn (Tag $tag) => mb_strtolower($tag->name) === mb_strtolower($name))
            ->sortBy(fn (Tag $tag) => $tag->user_id === null ? 0 : 1)
            ->first();

        if ($existing) {
            return response()->json($existing->only(['id', 'name', 'color', 'user_id']));
        }

        $tag = Tag::create([
            'name' => $name,
            'color' => $data['color'] ?? '#64748B',
            'user_id' => $user->id,
        ]);

        return response()->json($tag->only(['id', 'name', 'color', 'user_id']), 201);
    }

    /** DELETE /api/my-tags/{tag} : seulement ses propres étiquettes */
    public function destroy(Request $request, Tag $tag)
    {
        abort_unless($tag->user_id === $request->user()->id, 403, 'Vous ne pouvez supprimer que vos propres étiquettes.');

        $tag->delete();

        return response()->noContent();
    }
}
