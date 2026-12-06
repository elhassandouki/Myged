<?php

namespace App\Http\Controllers\Api;

use App\Enums\AccessLevel;
use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Document;
use App\Models\Share;
use App\Models\ShareLink;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class ShareController extends Controller
{
    /** POST /api/documents/{document}/shares : partager avec un utilisateur ou un département */
    public function store(Request $request, Document $document)
    {
        Gate::authorize('share', $document);

        $data = $request->validate([
            'user_id' => ['required_without:department_id', 'prohibits:department_id', 'nullable', 'exists:users,id'],
            'department_id' => ['required_without:user_id', 'nullable', 'exists:departments,id'],
            'access_level' => ['required', Rule::enum(AccessLevel::class)],
            'expires_at' => ['nullable', 'date', 'after:now'],
        ]);

        $share = Share::updateOrCreate(
            [
                'document_id' => $document->id,
                'user_id' => $data['user_id'] ?? null,
                'department_id' => $data['department_id'] ?? null,
            ],
            [
                'shared_by' => $request->user()->id,
                'access_level' => $data['access_level'],
                'expires_at' => $data['expires_at'] ?? null,
            ]
        );

        ActivityLog::record('document.shared', $document, null, $data);
        // Ici : $share->recipient?->notify(new DocumentShared($share));

        return response()->json($share, 201);
    }

    /** DELETE /api/shares/{share} : retirer un partage */
    public function destroy(Share $share)
    {
        Gate::authorize('share', $share->document);

        $share->delete();
        ActivityLog::record('document.unshared', $share->document);

        return response()->noContent();
    }

    /** POST /api/documents/{document}/links : créer un lien public */
    public function createLink(Request $request, Document $document)
    {
        Gate::authorize('share', $document);

        $data = $request->validate([
            'password' => ['nullable', 'string', 'min:6'],
            'access_level' => ['required', Rule::in(['view', 'download'])],
            'expires_at' => ['nullable', 'date', 'after:now'],
            'max_downloads' => ['nullable', 'integer', 'min:1'],
        ]);

        $link = $document->shareLinks()->create([...$data, 'user_id' => $request->user()->id]);

        ActivityLog::record('share_link.created', $document);

        return response()->json([
            'id' => $link->id,
            'url' => url('/api/public/links/'.$link->token),
            'expires_at' => $link->expires_at,
        ], 201);
    }

    /** GET /api/public/links/{token}?password=... : accès SANS compte */
    public function publicDownload(Request $request, string $token)
    {
        $link = ShareLink::where('token', $token)->with('document.latestVersion')->firstOrFail();

        abort_unless($link->isUsable(), 410, 'Ce lien a expiré ou a été désactivé.');
        abort_unless($link->checkPassword($request->input('password')), 403, 'Mot de passe incorrect.');

        $version = $link->document->latestVersion;
        $link->increment('download_count');
        ActivityLog::record('share_link.accessed', $link->document, null, ['link_id' => $link->id]);

        return $link->access_level === AccessLevel::Download
            ? Storage::disk('local')->download($version->file_path, $version->original_name)
            : Storage::disk('local')->response($version->file_path, $version->original_name);
    }
}
