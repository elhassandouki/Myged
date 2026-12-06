<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolePermissionSeeder extends Seeder
{
    /** Permissions de l'application : "ressource.action" */
    public const PERMISSIONS = [
        'documents.view', 'documents.view-all', 'documents.create', 'documents.update',
        'documents.delete', 'documents.restore', 'documents.force-delete',
        'documents.download', 'documents.share', 'documents.archive',
        'folders.view', 'folders.create', 'folders.update', 'folders.delete',
        'categories.manage', 'tags.manage',
        'users.manage', 'departments.manage', 'roles.manage',
        'activity-logs.view',
    ];

    public function run(): void
    {
        // Toujours vider le cache de Spatie avant de modifier rôles/permissions
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach (self::PERMISSIONS as $name) {
            Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
        }

        $roles = [
            // Toutes les permissions (et Gate::before le laisse tout faire)
            'admin' => self::PERMISSIONS,

            'archiviste' => [
                'documents.view', 'documents.view-all', 'documents.create', 'documents.update',
                'documents.delete', 'documents.restore', 'documents.download', 'documents.share',
                'documents.archive',
                'folders.view', 'folders.create', 'folders.update', 'folders.delete',
                'categories.manage', 'tags.manage', 'activity-logs.view',
            ],

            'employe' => [
                'documents.view', 'documents.create', 'documents.update', 'documents.delete',
                'documents.restore', 'documents.download', 'documents.share',
                'folders.view', 'folders.create', 'folders.update', 'folders.delete',
            ],

            'lecteur' => ['documents.view', 'documents.download', 'folders.view'],
        ];

        foreach ($roles as $roleName => $permissions) {
            Role::firstOrCreate(['name' => $roleName, 'guard_name' => 'web'])
                ->syncPermissions($permissions);
        }
    }
}
