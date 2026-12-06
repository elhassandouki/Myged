<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

/**
 * Authentification SPA avec Sanctum (cookies de session).
 * Côté React : GET /sanctum/csrf-cookie puis POST /api/login.
 */
class AuthController extends Controller
{
    public function login(Request $request)
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required'],
        ]);

        if (! Auth::attempt([...$credentials, 'is_active' => true], $request->boolean('remember'))) {
            ActivityLog::record('auth.failed', null, $credentials['email']);
            throw ValidationException::withMessages(['email' => 'Identifiants incorrects ou compte désactivé.']);
        }

        $request->session()->regenerate();
        $request->user()->forceFill(['last_login_at' => now()])->save();
        ActivityLog::record('auth.login', $request->user());

        return $this->me($request);
    }

    /** Utilisateur connecté + rôles + permissions : le front s'en sert pour afficher/masquer */
    public function me(Request $request)
    {
        $user = $request->user()->load('department:id,name,code');

        return response()->json([
            'user' => $user,
            'roles' => $user->getRoleNames(),
            'permissions' => $user->hasRole('admin')
                ? \Spatie\Permission\Models\Permission::pluck('name')
                : $user->getAllPermissions()->pluck('name'),
        ]);
    }

    public function logout(Request $request)
    {
        ActivityLog::record('auth.logout', $request->user());
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }
}
