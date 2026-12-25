<?php

namespace App\Providers;

use App\Models\User;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Facades\Schema;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // MYGED : le kit Laravel (Fortify) n'est plus utilisé, la connexion passe par /api/login.
        // Tant que le paquet est encore installé, ses routes (/register, /login…) ne sont pas chargées.
        if (class_exists(\Laravel\Fortify\Fortify::class)) {
            \Laravel\Fortify\Fortify::ignoreRoutes();
        }
    }

    public function boot(): void
    {
        // Super-administrateur : toutes les vérifications (permissions + policies) passent.
        // Retourner null (et pas false) laisse les autres règles s'appliquer aux autres rôles.
        Gate::before(fn (User $user, string $ability) => $user->hasRole('admin') ? true : null);

        Schema::defaultStringLength(191);
    }
}
