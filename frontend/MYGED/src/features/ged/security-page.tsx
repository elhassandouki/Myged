import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { PageMeta } from "@/components/shared/page-meta";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useTranslations } from "@/i18n";
import { PencilIcon, PlusIcon, TrashBinIcon } from "@/icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  initialPermissions,
  initialRoles,
  permissionStorageKey,
  roleStorageKey,
  type GedPermission,
  type GedPermissionRole,
} from "./security-data";
import { initialUsers } from "./organization/types";

type SecurityKind = "roles" | "permissions";
type RoleFormValues = { name: string; guard_name: "web" | "api" };
type PermissionFormValues = { name: string; guard_name: "web" | "api" };

function readStored<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function SecurityPage({ kind }: { kind: SecurityKind }) {
  const t = useTranslations("ged.security");
  const [roles, setRoles] = useState<GedPermissionRole[]>(() =>
    readStored(roleStorageKey, initialRoles),
  );
  const [permissions, setPermissions] = useState<GedPermission[]>(() =>
    readStored(permissionStorageKey, initialPermissions),
  );
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [permissionDialogOpen, setPermissionDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<GedPermissionRole | null>(
    null,
  );
  const [editingPermission, setEditingPermission] =
    useState<GedPermission | null>(null);
  const [selectedPermissions, setSelectedPermissions] = useState<number[]>([]);
  const roleSchema = z.object({
    name: z.string().trim().min(2, t("validationName")),
    guard_name: z.enum(["web", "api"]),
  });
  const permissionSchema = z.object({
    name: z.string().trim().min(3, t("validationPermission")),
    guard_name: z.enum(["web", "api"]),
  });
  const roleForm = useForm<RoleFormValues>({
    resolver: zodResolver(roleSchema),
    defaultValues: { name: "", guard_name: "web" },
  });
  const permissionForm = useForm<PermissionFormValues>({
    resolver: zodResolver(permissionSchema),
    defaultValues: { name: "", guard_name: "web" },
  });

  useEffect(() => {
    localStorage.setItem(roleStorageKey, JSON.stringify(roles));
  }, [roles]);
  useEffect(() => {
    localStorage.setItem(permissionStorageKey, JSON.stringify(permissions));
  }, [permissions]);

  const openRoleCreate = () => {
    setEditingRole(null);
    setSelectedPermissions([]);
    roleForm.reset({ name: "", guard_name: "web" });
    setRoleDialogOpen(true);
  };
  const openRoleEdit = (role: GedPermissionRole) => {
    setEditingRole(role);
    setSelectedPermissions(role.permission_ids);
    roleForm.reset({
      name: role.name,
      guard_name: role.guard_name as "web" | "api",
    });
    setRoleDialogOpen(true);
  };
  const saveRole = (values: RoleFormValues) => {
    const duplicate = roles.some(
      (role) =>
        role.name.toLocaleLowerCase() === values.name.toLocaleLowerCase() &&
        role.guard_name === values.guard_name &&
        role.id !== editingRole?.id,
    );
    if (duplicate) {
      roleForm.setError("name", { message: t("duplicate") });
      return;
    }
    if (editingRole) {
      setRoles((current) =>
        current.map((role) =>
          role.id === editingRole.id
            ? { ...role, ...values, permission_ids: selectedPermissions }
            : role,
        ),
      );
    } else {
      setRoles((current) => [
        { id: Date.now(), ...values, permission_ids: selectedPermissions },
        ...current,
      ]);
    }
    setRoleDialogOpen(false);
  };

  const openPermissionCreate = () => {
    setEditingPermission(null);
    permissionForm.reset({ name: "", guard_name: "web" });
    setPermissionDialogOpen(true);
  };
  const openPermissionEdit = (permission: GedPermission) => {
    setEditingPermission(permission);
    permissionForm.reset({
      name: permission.name,
      guard_name: permission.guard_name as "web" | "api",
    });
    setPermissionDialogOpen(true);
  };
  const savePermission = (values: PermissionFormValues) => {
    const duplicate = permissions.some(
      (permission) =>
        permission.name.toLocaleLowerCase() ===
          values.name.toLocaleLowerCase() &&
        permission.guard_name === values.guard_name &&
        permission.id !== editingPermission?.id,
    );
    if (duplicate) {
      permissionForm.setError("name", { message: t("duplicate") });
      return;
    }
    if (editingPermission) {
      setPermissions((current) =>
        current.map((permission) =>
          permission.id === editingPermission.id
            ? { ...permission, ...values }
            : permission,
        ),
      );
    } else {
      setPermissions((current) => [{ id: Date.now(), ...values }, ...current]);
    }
    setPermissionDialogOpen(false);
  };

  const deleteRole = (role: GedPermissionRole) => {
    if (!window.confirm(t("confirmDeleteRole", { name: role.name }))) return;
    setRoles((current) => current.filter((item) => item.id !== role.id));
    const usersKey = "myged.users";
    try {
      const storedUsers = localStorage.getItem(usersKey);
      const users = storedUsers
        ? (JSON.parse(storedUsers) as Array<{ roles?: number[] }>)
        : initialUsers;
      localStorage.setItem(
        usersKey,
        JSON.stringify(
          users.map((user) => ({
            ...user,
            roles: (user.roles ?? []).filter((roleId) => roleId !== role.id),
          })),
        ),
      );
    } catch {
      // Local role cleanup is best-effort.
    }
  };

  const deletePermission = (permission: GedPermission) => {
    if (
      !window.confirm(t("confirmDeletePermission", { name: permission.name }))
    )
      return;
    setPermissions((current) =>
      current.filter((item) => item.id !== permission.id),
    );
    setRoles((current) =>
      current.map((role) => ({
        ...role,
        permission_ids: role.permission_ids.filter(
          (id) => id !== permission.id,
        ),
      })),
    );
    try {
      const storedUsers = localStorage.getItem("myged.users");
      const users = storedUsers
        ? (JSON.parse(storedUsers) as Array<{ directPermissionIds?: number[] }>)
        : initialUsers;
      localStorage.setItem(
        "myged.users",
        JSON.stringify(
          users.map((user) => ({
            ...user,
            directPermissionIds: (user.directPermissionIds ?? []).filter(
              (id) => id !== permission.id,
            ),
          })),
        ),
      );
    } catch {
      // Local permission cleanup is best-effort.
    }
  };

  const isRoles = kind === "roles";
  const title = t(isRoles ? "rolesTitle" : "permissionsTitle");

  return (
    <div>
      <PageMeta
        title={title}
        description={t(isRoles ? "rolesDescription" : "permissionsDescription")}
      />
      <PageBreadcrumb pageTitle={title} />

      <section className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800">
          <div>
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              {title}
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {t(isRoles ? "rolesDescription" : "permissionsDescription")}
            </p>
          </div>
          <Button onClick={isRoles ? openRoleCreate : openPermissionCreate}>
            <PlusIcon />
            {t(isRoles ? "addRole" : "addPermission")}
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100 dark:divide-gray-800">
            <thead className="bg-gray-50 dark:bg-gray-900/40">
              <tr>
                <th className="px-5 py-3 text-start text-xs font-medium text-gray-500 uppercase dark:text-gray-400">
                  {t("name")}
                </th>
                <th className="px-5 py-3 text-start text-xs font-medium text-gray-500 uppercase dark:text-gray-400">
                  {t("guard")}
                </th>
                <th className="px-5 py-3 text-start text-xs font-medium text-gray-500 uppercase dark:text-gray-400">
                  {t(isRoles ? "permissionsCount" : "assignedRoles")}
                </th>
                <th className="px-5 py-3 text-start text-xs font-medium text-gray-500 uppercase dark:text-gray-400">
                  {t("actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {isRoles
                ? roles.map((role) => (
                    <tr key={role.id}>
                      <td className="px-5 py-4 text-sm font-medium text-gray-800 dark:text-white/90">
                        {role.name}
                      </td>
                      <td className="px-5 py-4 text-sm text-gray-700 dark:text-gray-300">
                        {role.guard_name}
                      </td>
                      <td className="px-5 py-4 text-sm text-gray-700 dark:text-gray-300">
                        {role.permission_ids.length}{" "}
                        {t("permissionsCountLabel")}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <Button
                            size="icon-sm"
                            variant="outline"
                            aria-label={t("edit")}
                            onClick={() => openRoleEdit(role)}
                          >
                            <PencilIcon />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="outline"
                            aria-label={t("delete")}
                            onClick={() => deleteRole(role)}
                          >
                            <TrashBinIcon className="text-red-500" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                : permissions.map((permission) => (
                    <tr key={permission.id}>
                      <td className="font-mono px-5 py-4 text-sm text-gray-800 dark:text-white/90">
                        {permission.name}
                      </td>
                      <td className="px-5 py-4 text-sm text-gray-700 dark:text-gray-300">
                        {permission.guard_name}
                      </td>
                      <td className="px-5 py-4 text-sm text-gray-700 dark:text-gray-300">
                        {
                          roles.filter((role) =>
                            role.permission_ids.includes(permission.id),
                          ).length
                        }{" "}
                        {t("rolesCountLabel")}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <Button
                            size="icon-sm"
                            variant="outline"
                            aria-label={t("edit")}
                            onClick={() => openPermissionEdit(permission)}
                          >
                            <PencilIcon />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="outline"
                            aria-label={t("delete")}
                            onClick={() => deletePermission(permission)}
                          >
                            <TrashBinIcon className="text-red-500" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog open={roleDialogOpen} onOpenChange={setRoleDialogOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader className="pe-10">
            <DialogTitle>
              {t(editingRole ? "editRole" : "createRole")}
            </DialogTitle>
            <DialogDescription>{t("roleFormDescription")}</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={roleForm.handleSubmit(saveRole)}
            className="space-y-4"
            noValidate
          >
            <Field data-invalid={Boolean(roleForm.formState.errors.name)}>
              <FieldLabel>{t("name")}</FieldLabel>
              <Input
                {...roleForm.register("name")}
                aria-invalid={Boolean(roleForm.formState.errors.name)}
              />
              <FieldError errors={[roleForm.formState.errors.name]} />
            </Field>
            <Field>
              <FieldLabel>{t("guard")}</FieldLabel>
              <select
                {...roleForm.register("guard_name")}
                className="h-11 w-full rounded-[10px] border border-gray-300 bg-white px-4 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                <option value="web">web</option>
                <option value="api">api</option>
              </select>
            </Field>
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                {t("assignPermissions")}
              </legend>
              <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                {permissions.map((permission) => (
                  <label
                    key={permission.id}
                    className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-white/5"
                  >
                    <input
                      type="checkbox"
                      checked={selectedPermissions.includes(permission.id)}
                      onChange={() =>
                        setSelectedPermissions((current) =>
                          current.includes(permission.id)
                            ? current.filter((id) => id !== permission.id)
                            : [...current, permission.id],
                        )
                      }
                      className="size-4 accent-brand-500"
                    />
                    <span className="font-mono">{permission.name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <DialogFooter className="mx-0 mb-0 p-0 pt-2">
              <Button
                variant="outline"
                type="button"
                onClick={() => setRoleDialogOpen(false)}
              >
                {t("cancel")}
              </Button>
              <Button type="submit">{t("save")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={permissionDialogOpen}
        onOpenChange={setPermissionDialogOpen}
      >
        <DialogContent>
          <DialogHeader className="pe-10">
            <DialogTitle>
              {t(editingPermission ? "editPermission" : "createPermission")}
            </DialogTitle>
            <DialogDescription>
              {t("permissionFormDescription")}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={permissionForm.handleSubmit(savePermission)}
            className="space-y-4"
            noValidate
          >
            <Field data-invalid={Boolean(permissionForm.formState.errors.name)}>
              <FieldLabel>{t("name")}</FieldLabel>
              <Input
                {...permissionForm.register("name")}
                placeholder="documents.view"
                aria-invalid={Boolean(permissionForm.formState.errors.name)}
              />
              <FieldError errors={[permissionForm.formState.errors.name]} />
            </Field>
            <Field>
              <FieldLabel>{t("guard")}</FieldLabel>
              <select
                {...permissionForm.register("guard_name")}
                className="h-11 w-full rounded-[10px] border border-gray-300 bg-white px-4 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                <option value="web">web</option>
                <option value="api">api</option>
              </select>
            </Field>
            <DialogFooter className="mx-0 mb-0 p-0 pt-2">
              <Button
                variant="outline"
                type="button"
                onClick={() => setPermissionDialogOpen(false)}
              >
                {t("cancel")}
              </Button>
              <Button type="submit">{t("save")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
