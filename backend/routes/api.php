<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AccessRequestController;
use App\Http\Controllers\Api\ActivityLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BackupController;
use App\Http\Controllers\Api\CatalogController;
use App\Http\Controllers\Api\CommentController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DocumentController;
use App\Http\Controllers\Api\DocumentVersionController;
use App\Http\Controllers\Api\FavoriteController;
use App\Http\Controllers\Api\LookupController;
use App\Http\Controllers\Api\MyTagController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\PasswordResetController;
use App\Http\Controllers\Api\PermissionController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\RoleController;
use App\Http\Controllers\Api\ShareController;
use App\Http\Controllers\Api\ShareLinkController;
use App\Http\Controllers\Api\UserController;

// MYGED : 10 tentatives par minute et par adresse IP
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');

// MYGED : mot de passe oublié (sans connexion) — demande du code, vérification, nouveau mot de passe
Route::middleware('throttle:10,1')->prefix('password')->group(function () {
    Route::post('/forgot', [PasswordResetController::class, 'forgot']);
    Route::post('/verify', [PasswordResetController::class, 'verify']);
    Route::post('/reset', [PasswordResetController::class, 'reset']);
});
Route::post('/logout', [AuthController::class, 'logout'])->middleware('auth:sanctum');
Route::get('/me', [AuthController::class, 'me'])->middleware('auth:sanctum');

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

// Liens publics (sans connexion) — MYGED : page de saisie du mot de passe côté front
Route::middleware('throttle:60,1')->group(function () {
    Route::get('/public/links/{token}', [ShareController::class, 'publicDownload']);
    Route::get('/public/links/{token}/info', [ShareController::class, 'publicInfo']);
});
Route::post('/public/links/{token}/open', [ShareController::class, 'publicOpen'])->middleware('throttle:10,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::apiResource('documents', DocumentController::class)->only(['index', 'store', 'show', 'update', 'destroy']);
    Route::get('/documents/{document}/download', [DocumentController::class, 'download']);
    Route::post('/documents/{document}/versions', [DocumentController::class, 'newVersion']);
    Route::post('/documents/{document}/archive', [DocumentController::class, 'archive']);
    Route::post('/documents/{id}/restore', [DocumentController::class, 'restore']);
    Route::post('/documents/{document}/shares', [ShareController::class, 'store']);
    Route::post('/documents/{document}/links', [ShareController::class, 'createLink']);
    Route::delete('/shares/{share}', [ShareController::class, 'destroy']);

    foreach (['categories', 'folders', 'tags', 'departments'] as $resource) {
        Route::get("/$resource", [CatalogController::class, 'index'])->defaults('resource', $resource);
        Route::post("/$resource", [CatalogController::class, 'store'])->defaults('resource', $resource);
        Route::put("/$resource/{id}", [CatalogController::class, 'update'])->defaults('resource', $resource);
        Route::patch("/$resource/{id}", [CatalogController::class, 'update'])->defaults('resource', $resource);
        Route::delete("/$resource/{id}", [CatalogController::class, 'destroy'])->defaults('resource', $resource);
    }
    Route::post('/folders/{id}/restore', [CatalogController::class, 'restore'])->defaults('resource', 'folders');

    // ------------------------------------------------------------------
    // MYGED — endpoints ajoutés pour l'intégration du front (React)
    // ------------------------------------------------------------------

    // Profil, tableau de bord, listes de référence
    Route::post('/me', [ProfileController::class, 'update']);
    Route::put('/me/password', [ProfileController::class, 'updatePassword']);
    Route::get('/dashboard', [DashboardController::class, 'index']);
    Route::get('/lookups', [LookupController::class, 'index']);

    // Documents : aperçu en ligne, suppression définitive, versions
    Route::get('/documents/{document}/preview', [DocumentController::class, 'preview']);
    Route::delete('/documents/{id}/force', [DocumentController::class, 'forceDelete']);
    Route::get('/document-versions', [DocumentVersionController::class, 'index']);

    // Partages internes (documents et dossiers) et liens publics
    Route::get('/shares', [ShareController::class, 'index']);
    Route::put('/shares/{share}', [ShareController::class, 'update']);
    Route::post('/folders/{folder}/shares', [ShareController::class, 'storeForFolder']);
    Route::get('/share-links', [ShareLinkController::class, 'index']);
    Route::put('/share-links/{shareLink}', [ShareLinkController::class, 'update']);
    Route::delete('/share-links/{shareLink}', [ShareLinkController::class, 'destroy']);

    // Demandes d'accès
    Route::get('/access-requests', [AccessRequestController::class, 'index']);
    Route::get('/access-requests/documents', [AccessRequestController::class, 'documents']);
    Route::post('/access-requests', [AccessRequestController::class, 'store']);
    Route::post('/access-requests/{accessRequest}/approve', [AccessRequestController::class, 'approve']);
    Route::post('/access-requests/{accessRequest}/reject', [AccessRequestController::class, 'reject']);
    Route::delete('/access-requests/{accessRequest}', [AccessRequestController::class, 'destroy']);

    // Collaboration
    Route::get('/favorites', [FavoriteController::class, 'index']);
    Route::post('/favorites', [FavoriteController::class, 'store']);
    Route::delete('/favorites/{document}', [FavoriteController::class, 'destroy']);
    Route::apiResource('comments', CommentController::class)->only(['index', 'store', 'update', 'destroy']);

    // MYGED (16/12) — étiquettes personnelles créées depuis le formulaire d'un document
    Route::get('/my-tags', [MyTagController::class, 'index']);
    Route::post('/my-tags', [MyTagController::class, 'store']);
    Route::delete('/my-tags/{tag}', [MyTagController::class, 'destroy']);

    // Journal et notifications
    Route::get('/activity-logs', [ActivityLogController::class, 'index']);

    // Sauvegardes (administrateur) : état, « Sauvegarder maintenant », téléchargement d'une archive
    Route::get('/backups', [BackupController::class, 'index']);
    Route::post('/backups/run', [BackupController::class, 'run'])->middleware('throttle:6,1');
    Route::get('/backups/download', [BackupController::class, 'download']);
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllAsRead']);
    Route::post('/notifications/{id}/read', [NotificationController::class, 'markAsRead']);
    Route::delete('/notifications/{id}', [NotificationController::class, 'destroy']);

    // Administration : utilisateurs, rôles, permissions
    Route::apiResource('users', UserController::class)->only(['index', 'store', 'update', 'destroy']);
    Route::apiResource('roles', RoleController::class)->only(['index', 'store', 'update', 'destroy']);
    Route::apiResource('permissions', PermissionController::class)->only(['index', 'store', 'update', 'destroy']);
});
