<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

/**
 * Rôles Spatie (permission roles.manage). Le rôle « admin » est protégé :
 * son nom est utilisé dans le code (Gate::before, AuthController::me).
 */
class RoleController extends Controller
{
    private const PROTECTED_ROLES = ['admin'];

    /** GET /api/roles */
    public function index()
    {
        Gate::authorize('roles.manage');

        $roles = Role::query()->with('permissions:id,name')->orderBy('id')->get();
        $userCounts = DB::table(config('permission.table_names.model_has_roles'))
            ->select('role_id', DB::raw('COUNT(*) as aggregate'))
            ->where('model_type', (new User)->getMorphClass())
            ->whereIn('role_id', $roles->pluck('id'))
            ->groupBy('role_id')
            ->pluck('aggregate', 'role_id');

        return response()->json([
            'data' => $roles->map(fn (Role $role) => $this->present(
                $role,
                (int) ($userCounts[$role->id] ?? 0),
            ))->values(),
        ]);
    }

    /** POST /api/roles */
    public function store(Request $request)
    {
        Gate::authorize('roles.manage');

        $data = $this->validated($request);
        $role = Role::create(['name' => $data['name'], 'guard_name' => 'web']);
        $role->syncPermissions(Permission::whereIn('id', $data['permission_ids'] ?? [])->get());

        ActivityLog::record('role.created', $role, $role->name);

        return response()->json($this->present($role->fresh(), 0), 201);
    }

    /** PUT /api/roles/{role} */
    public function update(Request $request, Role $role)
    {
        Gate::authorize('roles.manage');

        $data = $this->validated($request, $role);

        if (in_array($role->name, self::PROTECTED_ROLES, true) && $data['name'] !== $role->name) {
            abort(422, 'Le rôle « '.$role->name.' » ne peut pas être renommé.');
        }

        $role->update(['name' => $data['name']]);
        if (array_key_exists('permission_ids', $data)) {
            $role->syncPermissions(Permission::whereIn('id', $data['permission_ids'])->get());
        }

        ActivityLog::record('role.updated', $role, $role->name);

        $userCount = DB::table(config('permission.table_names.model_has_roles'))
            ->where('role_id', $role->id)
            ->where('model_type', (new User)->getMorphClass())
            ->count();

        return response()->json($this->present($role->fresh(), $userCount));
    }

    /** DELETE /api/roles/{role} */
    public function destroy(Role $role)
    {
        Gate::authorize('roles.manage');

        abort_if(in_array($role->name, self::PROTECTED_ROLES, true), 422, 'Le rôle « '.$role->name.' » ne peut pas être supprimé.');

        $role->delete();
        ActivityLog::record('role.deleted', null, $role->name);

        return response()->noContent();
    }

    private function validated(Request $request, ?Role $role = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:125',
                Rule::unique('roles', 'name')->where('guard_name', 'web')->ignore($role?->id)],
            'permission_ids' => ['sometimes', 'array'],
            'permission_ids.*' => ['integer', 'exists:permissions,id'],
        ]);
    }

    private function present(Role $role, int $userCount): array
    {
        $role->loadMissing('permissions:id,name');

        return [
            'id' => $role->id,
            'name' => $role->name,
            'guard_name' => $role->guard_name,
            'permission_ids' => $role->permissions->pluck('id')->values(),
            'users_count' => $userCount,
            'is_protected' => in_array($role->name, self::PROTECTED_ROLES, true),
        ];
    }
}
