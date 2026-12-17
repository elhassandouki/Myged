<?php

namespace App\Http\Controllers\Api;

use App\Enums\AccessLevel;
use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Document;
use App\Models\Folder;
use App\Models\Share;
use App\Models\ShareLink;
use App\Models\User;
use App\Notifications\DocumentShared;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class ShareController extends Controller
{
    /**
     * GET /api/shares?scope=given|received
     * Partages émis par l'utilisateur et partages qu'il reçoit (lui ou son département).
     * Un utilisateur ayant documents.view-all voit tous les partages.
     */
    public function index(Request $request)
    {
        $user = $request->user();
        $scope = $request->string('scope')->toString();

        $shares = Share::query()
            ->with(['document:id,reference,title', 'folder:id,name', 'sharer:id,name', 'recipient:id,name', 'department:id,name'])
            ->when($scope === 'given', fn ($q) => $q->where('shared_by', $user->id))
            ->when($scope === 'received', fn ($q) => $q->forRecipient($user))
            ->when(! in_array($scope, ['given', 'received'], true) && ! $user->can('documents.view-all'),
                fn ($q) => $q->where(fn ($q) => $q->where('shared_by', $user->id)->orWhere(fn ($q) => $q->forRecipient($user))))
            ->latest()
            ->paginate($request->integer('per_page', 50));

        return response()->json($shares);
    }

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
        $this->notifyRecipients($share);

        return response()->json($share, 201);
    }

    /** POST /api/folders/{folder}/shares : partager un dossier (et tout son contenu, RG16) */
    public function storeForFolder(Request $request, Folder $folder)
    {
        $this->authorizeFolderShare($request->user(), $folder);

        $data = $this->validatedShare($request);

        $share = Share::updateOrCreate(
            [
                'folder_id' => $folder->id,
                'user_id' => $data['user_id'] ?? null,
                'department_id' => $data['department_id'] ?? null,
            ],
            [
                'shared_by' => $request->user()->id,
                'access_level' => $data['access_level'],
                'expires_at' => $data['expires_at'] ?? null,
            ]
        );

        ActivityLog::record('folder.shared', $folder, null, $data);
        $this->notifyRecipients($share);

        return response()->json($share, 201);
    }

    /** PUT /api/shares/{share} : modifier le niveau d'accès ou l'expiration */
    public function update(Request $request, Share $share)
    {
        $this->authorizeShare($request->user(), $share);

        $data = $request->validate([
            'access_level' => ['required', Rule::enum(AccessLevel::class)],
            'expires_at' => ['nullable', 'date', 'after:now'],
        ]);

        $share->update($data);
        ActivityLog::record('share.updated', $share->document ?? $share->folder, null, $data);

        return response()->json($share->fresh(['document:id,reference,title', 'folder:id,name', 'sharer:id,name', 'recipient:id,name', 'department:id,name']));
    }

    /** DELETE /api/shares/{share} : retirer un partage */
    public function destroy(Request $request, Share $share)
    {
        // Un partage peut porter sur un document OU sur un dossier (RG16)
        $this->authorizeShare($request->user(), $share);

        $share->delete();
        ActivityLog::record($share->document_id ? 'document.unshared' : 'folder.unshared', $share->document ?? $share->folder);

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
            'url' => $link->publicUrl(),
            'expires_at' => $link->expires_at,
        ], 201);
    }

    /**
     * GET /api/public/links/{token}/info (sans connexion)
     * Ce que la page publique affiche avant d'ouvrir le fichier : titre, besoin
     * d'un mot de passe, état du lien. Ne compte pas comme un téléchargement.
     */
    public function publicInfo(string $token)
    {
        $link = ShareLink::where('token', $token)->firstOrFail();
        $document = $link->document()->with('latestVersion')->first();
        $reason = $document?->latestVersion ? $link->unavailableReason() : 'unavailable';

        return response()->json([
            'reference' => $document?->reference,
            'title' => $document?->title,
            'access_level' => $link->access_level,
            'has_password' => $link->password !== null,
            'expires_at' => $link->expires_at,
            'available' => $reason === null,
            'reason' => $reason,
            'file' => $document?->latestVersion ? [
                'name' => $document->latestVersion->original_name,
                'mime_type' => $document->latestVersion->mime_type,
                'size' => $document->latestVersion->size,
                'inline' => in_array($document->latestVersion->mime_type, config('myged.inline_mimes', []), true),
            ] : null,
        ]);
    }

    /**
     * POST /api/public/links/{token}/open { password?, download? } (sans connexion)
     * Vérifie le mot de passe puis renvoie le fichier : affiché dans la page pour
     * un lien « lecture », téléchargé pour un lien « téléchargement ».
     */
    public function publicOpen(Request $request, string $token)
    {
        $link = ShareLink::where('token', $token)->firstOrFail();

        return $this->servePublicLink($link, $request->input('password'), $request->boolean('download'));
    }

    /**
     * GET /api/public/links/{token} : ancienne adresse des liens, gardée pour les
     * liens déjà envoyés. Un lien protégé redirige vers la page de saisie.
     */
    public function publicDownload(Request $request, string $token)
    {
        $link = ShareLink::where('token', $token)->firstOrFail();

        if ($link->password !== null) {
            return redirect()->away($link->publicUrl());
        }

        return $this->servePublicLink($link, null, false);
    }

    private function servePublicLink(ShareLink $link, ?string $password, bool $wantsDownload)
    {
        $document = $link->document()->with('latestVersion')->first();

        abort_unless($document?->latestVersion, 410, 'Ce document n\'est plus disponible.');
        abort_unless($link->isUsable(), 410, 'Ce lien a expiré ou a été désactivé.');
        abort_unless($link->checkPassword($password), 403, 'Mot de passe incorrect.');

        $version = $document->latestVersion;
        $link->increment('download_count');
        ActivityLog::record('share_link.accessed', $document, null, ['link_id' => $link->id]);

        // Un lien « lecture » ne permet pas de télécharger.
        $download = $link->access_level === AccessLevel::Download && $wantsDownload;

        return DocumentController::fileResponse($version, forceDownload: $download);
    }

    private function validatedShare(Request $request): array
    {
        return $request->validate([
            'user_id' => ['required_without:department_id', 'prohibits:department_id', 'nullable', 'exists:users,id'],
            'department_id' => ['required_without:user_id', 'nullable', 'exists:departments,id'],
            'access_level' => ['required', Rule::enum(AccessLevel::class)],
            'expires_at' => ['nullable', 'date', 'after:now'],
        ]);
    }

    /** Même règle que DocumentPolicy::share, appliquée au dossier */
    private function authorizeFolderShare(User $user, Folder $folder): void
    {
        abort_unless(
            $user->can('documents.share') && ($folder->user_id === $user->id || $user->can('documents.view-all')),
            403,
            'Vous ne pouvez pas partager ce dossier.'
        );
    }

    private function authorizeShare(User $user, Share $share): void
    {
        if ($share->document_id) {
            Gate::forUser($user)->authorize('share', $share->document()->withTrashed()->firstOrFail());

            return;
        }

        $this->authorizeFolderShare($user, $share->folder()->withTrashed()->firstOrFail());
    }

    /** Notification « base de données » au destinataire (ou aux membres du département) */
    private function notifyRecipients(Share $share): void
    {
        $recipients = $share->user_id
            ? User::whereKey($share->user_id)->get()
            : User::where('department_id', $share->department_id)->where('is_active', true)->get();

        Notification::send($recipients->reject(fn (User $u) => $u->id === $share->shared_by), new DocumentShared($share));
    }
}
