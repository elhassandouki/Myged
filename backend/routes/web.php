<?php

use Illuminate\Support\Facades\Route;

/*
 * MYGED : le backend ne sert que l'API (routes/api.php) au frontend React.
 * L'adresse racine renvoie vers l'interface E-docyra.
 */
Route::get('/', fn () => redirect()->away(config('myged.frontend_url')));
