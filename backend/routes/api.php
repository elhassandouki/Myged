<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CatalogController;
use App\Http\Controllers\Api\DocumentController;
use App\Http\Controllers\Api\ShareController;

Route::post('/login', [AuthController::class, 'login']);
Route::post('/logout', [AuthController::class, 'logout'])->middleware('auth:sanctum');
Route::get('/me', [AuthController::class, 'me'])->middleware('auth:sanctum');

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::get('/public/links/{token}', [ShareController::class, 'publicDownload']);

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
});
