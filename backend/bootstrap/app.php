<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // MYGED : le frontend React (port 3000) s'authentifie par cookie de session Sanctum.
        $middleware->statefulApi();

        // Visiteur non connecté : la connexion se fait sur le frontend (l'API, elle, répond 401 en JSON).
        $middleware->redirectGuestsTo(fn () => rtrim(config('myged.frontend_url'), '/').'/signin');
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
