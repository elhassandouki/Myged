<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\DocumentVersion;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

/**
 * Gestion des comptes (permission users.manage) :
 * informations, département, rôles Spatie et permissions directes.
 */
class UserController extends Controller
{
    /** GET /api/users?q=... */
    public function index(Request $request)
    {
        Gate::authorize('users.manage');

        $users = User::query()
            ->with(['department:id,name,code', 'roles:id,name', 'permissions:id,name'])
            ->when($request->filled('q'), function ($query) use ($request) {
                $term = '%'.$request->string('q')->trim()->toString().'%';
                $query->where(fn ($q) => $q->where('name', 'like', $term)->orWhere('email', 'like', $term));
            })
            ->orderBy('name')
            ->paginate($request->integer('per_page', 100));

        $users->getCollection()->transform(fn (User $user) => $this->present($user));

        return response()->json($users);
    }

    /** POST /api/users */
    public function store(Request $request)
    {
        Gate::authorize('users.manage');

        $data = $this->validated($request);

        $user = DB::transaction(function () use ($data) {
            $user = new User(collect($data)->except(['role_ids', 'permission_ids'])->all());
            // Compte créé par un administrateur : e-mail considéré comme vérifié.
            $user->forceFill(['email_verified_at' => now()])->save();
            $this->syncAccess($user, $data);

            return $user;
        });

        ActivityLog::record('user.created', $user, $user->email);

        return response()->json($this->present($user->fresh()), 201);
    }

    /** PUT /api/users/{user} */
    public function update(Request $request, User $user)
    {
        Gate::authorize('users.manage');

        $data = $this->validated($request, $user);

        if ($user->is($request->user()) && array_key_exists('is_active', $data) && ! $data['is_active']) {
            abort(422, 'Vous ne pouvez pas désactiver votre propre compte.');
        }

        DB::transaction(function () use ($user, $data) {
            $attributes = collect($data)->except(['role_ids', 'permission_ids'])->all();
            if (blank($attributes['password'] ?? null)) {
                unset($attributes['password']);    // mot de passe inchangé
            }
            $user->update($attributes);
            $this->syncAccess($user, $data);
        });

        ActivityLog::record('user.updated', $user, $user->email);

        return response()->json($this->present($user->fresh()));
    }

    /** DELETE /api/users/{user} */
    public function destroy(Request $request, User $user)
    {
        Gate::authorize('users.manage');

        abort_if($user->is($request->user()), 422, 'Vous ne pouvez pas supprimer votre propre compte.');

        // documents, dossiers et versions référencent users en RESTRICT (modèle de données)
        $message = 'Cet utilisateur possède encore des documents, dossiers ou versions. Désactivez-le plutôt.';
        $hasDependents = $user->documents()->withTrashed()->exists()
            || $user->folders()->withTrashed()->exists()
            || DocumentVersion::where('user_id', $user->id)->exists();
        abort_if($hasDependents, 409, $message);

        try {
            // Transaction : si la suppression échoue, le détachement des rôles (HasRoles) est annulé.
            DB::transaction(fn () => $user->delete());
        } catch (QueryException) {
            abort(409, $message);
        }

        ActivityLog::record('user.deleted', null, $user->email);

        return response()->noContent();
    }

    private function validated(Request $request, ?User $user = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:191', Rule::unique('users', 'email')->ignore($user?->id)],
            'password' => [$user ? 'nullable' : 'required', 'string', 'min:8'],
            'phone' => ['nullable', 'string', 'max:20'],
            'department_id' => ['nullable', 'exists:departments,id'],
            'is_active' => ['sometimes', 'boolean'],
            'role_ids' => ['sometimes', 'array'],
            'role_ids.*' => ['integer', 'exists:roles,id'],
            'permission_ids' => ['sometimes', 'array'],
            'permission_ids.*' => ['integer', 'exists:permissions,id'],
        ]);
    }

    private function syncAccess(User $user, array $data): void
    {
        if (array_key_exists('role_ids', $data)) {
            $user->syncRoles(Role::whereIn('id', $data['role_ids'])->get());
        }
        if (array_key_exists('permission_ids', $data)) {
            $user->syncPermissions(Permission::whereIn('id', $data['permission_ids'])->get());
        }
    }

    /** Format attendu par la page Utilisateurs du front */
    private function present(User $user): array
    {
        $user->loadMissing(['department:id,name,code', 'roles:id,name', 'permissions:id,name']);

        return [
            ...$user->only(['id', 'name', 'email', 'phone', 'department_id', 'is_active', 'avatar_path', 'last_login_at', 'created_at']),
            'department' => $user->department,
            'roles' => $user->roles->map->only(['id', 'name'])->values(),
            'role_ids' => $user->roles->pluck('id')->values(),
            'permission_ids' => $user->permissions->pluck('id')->values(),
        ];
    }
}
