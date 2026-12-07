<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

/**
 * Profil de l'utilisateur connecté (page « Mon profil » du front).
 * Les avatars sont stockés sur le disque « public » : exécuter `php artisan storage:link`.
 */
class ProfileController extends Controller
{
    /** POST /api/me (multipart : name, email, phone, avatar, remove_avatar) */
    public function update(Request $request)
    {
        $user = $request->user();

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:191', Rule::unique('users', 'email')->ignore($user->id)],
            'phone' => ['nullable', 'string', 'max:20'],
            'avatar' => ['nullable', 'image', 'max:2048'],
            'remove_avatar' => ['sometimes', 'boolean'],
        ]);

        if ($request->hasFile('avatar') || $request->boolean('remove_avatar')) {
            if ($user->avatar_path) {
                Storage::disk('public')->delete($user->avatar_path);
            }
            $user->avatar_path = $request->hasFile('avatar')
                ? $request->file('avatar')->store('avatars', 'public')
                : null;
        }

        $user->fill(collect($data)->only(['name', 'email', 'phone'])->all())->save();
        ActivityLog::record('profile.updated', $user);

        return app(AuthController::class)->me($request);
    }

    /** PUT /api/me/password */
    public function updatePassword(Request $request)
    {
        $data = $request->validate([
            'current_password' => ['required', 'current_password:web'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $request->user()->forceFill(['password' => $data['password']])->save();
        ActivityLog::record('profile.password_changed', $request->user());

        return response()->noContent();
    }
}
