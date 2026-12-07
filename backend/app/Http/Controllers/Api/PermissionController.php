<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Spatie\Permission\Models\Permission;

/**
 * Catalogue des permissions Spatie (permission roles.manage).
 * Les permissions « système » (RolePermissionSeeder::PERMISSIONS) sont utilisées
 * par les policies et contrôleurs : elles ne peuvent être ni renommées ni supprimées.
 */
class PermissionController extends Controller
{
    /** GET /api/permissions */
    public function index()
    {
        Gate::authorize('roles.manage');

        $permissions = Permission::query()->withCount('roles')->orderBy('name')->get();

        return response()->json([
            'data' => $permissions->map(fn (Permission $permission) => $this->present($permission))->values(),
        ]);
    }

    /** POST /api/permissions */
    public function store(Request $request)
    {
        Gate::authorize('roles.manage');

        $data = $this->validated($request);
        $permission = Permission::create(['name' => $data['name'], 'guard_name' => 'web']);

        ActivityLog::record('permission.created', $permission, $permission->name);

        return response()->json($this->present($permission), 201);
    }

    /** PUT /api/permissions/{permission} */
    public function update(Request $request, Permission $permission)
    {
        Gate::authorize('roles.manage');

        $data = $this->validated($request, $permission);
        abort_if($this->isSystem($permission) && $data['name'] !== $permission->name, 422,
            'Cette permission est utilisée par l\'application et ne peut pas être renommée.');

        $permission->update(['name' => $data['name']]);
        ActivityLog::record('permission.updated', $permission, $permission->name);

        return response()->json($this->present($permission->fresh()));
    }

    /** DELETE /api/permissions/{permission} */
    public function destroy(Permission $permission)
    {
        Gate::authorize('roles.manage');

        abort_if($this->isSystem($permission), 422,
            'Cette permission est utilisée par l\'application et ne peut pas être supprimée.');

        $permission->delete();
        ActivityLog::record('permission.deleted', null, $permission->name);

        return response()->noContent();
    }

    private function validated(Request $request, ?Permission $permission = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'min:3', 'max:125',
                Rule::unique('permissions', 'name')->where('guard_name', 'web')->ignore($permission?->id)],
        ]);
    }

    private function isSystem(Permission $permission): bool
    {
        return in_array($permission->name, RolePermissionSeeder::PERMISSIONS, true);
    }

    private function present(Permission $permission): array
    {
        return [
            'id' => $permission->id,
            'name' => $permission->name,
            'guard_name' => $permission->guard_name,
            'roles_count' => $permission->roles_count ?? $permission->roles()->count(),
            'is_system' => $this->isSystem($permission),
        ];
    }
}
