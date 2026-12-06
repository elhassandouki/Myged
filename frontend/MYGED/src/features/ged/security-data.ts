export interface GedPermission {
  id: number;
  name: string;
  guard_name: string;
}

export interface GedPermissionRole {
  id: number;
  name: string;
  guard_name: string;
  permission_ids: number[];
}

export const permissionStorageKey = "myged.permissions";
export const roleStorageKey = "myged.roles";

export const initialPermissions: GedPermission[] = [
  "documents.view",
  "documents.view-all",
  "documents.create",
  "documents.update",
  "documents.delete",
  "documents.restore",
  "documents.force-delete",
  "documents.download",
  "documents.share",
  "documents.archive",
  "folders.view",
  "folders.create",
  "folders.update",
  "folders.delete",
  "categories.manage",
  "tags.manage",
  "users.manage",
  "departments.manage",
  "roles.manage",
  "activity-logs.view",
].map((name, index) => ({ id: index + 1, name, guard_name: "web" }));

const allPermissionIds = initialPermissions.map((permission) => permission.id);
const archivistPermissions = [
  1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 20,
];
const employeePermissions = [1, 3, 4, 5, 6, 8, 9, 11, 12, 13, 14];
const readerPermissions = [1, 8, 11];

export const initialRoles: GedPermissionRole[] = [
  { id: 1, name: "admin", guard_name: "web", permission_ids: allPermissionIds },
  {
    id: 2,
    name: "archiviste",
    guard_name: "web",
    permission_ids: archivistPermissions,
  },
  {
    id: 3,
    name: "employe",
    guard_name: "web",
    permission_ids: employeePermissions,
  },
  {
    id: 4,
    name: "lecteur",
    guard_name: "web",
    permission_ids: readerPermissions,
  },
];
