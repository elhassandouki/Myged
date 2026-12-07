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
import { useCan } from "@/features/auth/use-can";
import { useLookups } from "@/features/ged/hooks/use-lookups";
import { useTranslations } from "@/i18n";
import { PencilIcon, PlusIcon, TrashBinIcon } from "@/icons";
import { api, ApiError, errorMessage } from "@/services/api-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { GedPermission, GedPermissionRole } from "./security-data";

/**
 * Rôles et permissions Spatie : /api/roles et /api/permissions (permission roles.manage).
 * Le guard est toujours « web » (seul guard configuré dans config/auth.php).
 * Le rôle « admin » et les permissions utilisées par le code sont protégés côté API.
 */
type SecurityKind = "roles" | "permissions";
type RoleFormValues = { name: string; guard_name: "web" };
type PermissionFormValues = { name: string; guard_name: "web" };

export default function SecurityPage({ kind }: { kind: SecurityKind }) {
  const t = useTranslations("ged.security");
  const can = useCan();
  const canManage = can("roles.manage");
  const { reload: reloadLookups } = useLookups();
  const [roles, setRoles] = useState<GedPermissionRole[]>([]);
  const [permissions, setPermissions] = useState<GedPermission[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");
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
    guard_name: z.enum(["web"]),
  });
  const permissionSchema = z.object({
    name: z.string().trim().min(3, t("validationPermission")),
    guard_name: z.enum(["web"]),
  });
  const roleForm = useForm<RoleFormValues>({
    resolver: zodResolver(roleSchema),
    defaultValues: { name: "", guard_name: "web" },
  });
  const permissionForm = useForm<PermissionFormValues>({
    resolver: zodResolver(permissionSchema),
    defaultValues: { name: "", guard_name: "web" },
  });

  const load = useCallback(async () => {
    try {
      const [roleResult, permissionResult] = await Promise.all([
        api<{ data: GedPermissionRole[] }>("/roles"),
        api<{ data: GedPermission[] }>("/permissions"),
      ]);
      setRoles(roleResult.data);
      setPermissions(permissionResult.data);
      setApiError("");
    } catch (error) {
      setApiError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleApiError = (error: unknown, form: "role" | "permission") => {
    if (error instanceof ApiError && error.errors.name) {
      (form === "role" ? roleForm : permissionForm).setError("name", {
        message: error.errors.name[0],
      });
    } else {
      setApiError(errorMessage(error));
    }
  };

  const openRoleCreate = () => {
    setEditingRole(null);
    setSelectedPermissions([]);
    roleForm.reset({ name: "", guard_name: "web" });
    setRoleDialogOpen(true);
  };
  const openRoleEdit = (role: GedPermissionRole) => {
    setEditingRole(role);
    setSelectedPermissions(role.permission_ids);
    roleForm.reset({ name: role.name, guard_name: "web" });
    setRoleDialogOpen(true);
  };
  const saveRole = async (values: RoleFormValues) => {
    try {
      await api(`/roles${editingRole ? `/${editingRole.id}` : ""}`, {
        method: editingRole ? "PUT" : "POST",
        body: JSON.stringify({
          name: values.name,
          permission_ids: selectedPermissions,
        }),
      });
      setRoleDialogOpen(false);
      await load();
      await reloadLookups();
    } catch (error) {
      handleApiError(error, "role");
    }
  };

  const openPermissionCreate = () => {
    setEditingPermission(null);
    permissionForm.reset({ name: "", guard_name: "web" });
    setPermissionDialogOpen(true);
  };
  const openPermissionEdit = (permission: GedPermission) => {
    setEditingPermission(permission);
    permissionForm.reset({ name: permission.name, guard_name: "web" });
    setPermissionDialogOpen(true);
  };
  const savePermission = async (values: PermissionFormValues) => {
    try {
      await api(
        `/permissions${editingPermission ? `/${editingPermission.id}` : ""}`,
        {
          method: editingPermission ? "PUT" : "POST",
          body: JSON.stringify({ name: values.name }),
        },
      );
      setPermissionDialogOpen(false);
      await load();
    } catch (error) {
      handleApiError(error, "permission");
    }
  };

  const deleteRole = async (role: GedPermissionRole) => {
    if (!window.confirm(t("confirmDeleteRole", { name: role.name }))) return;
    try {
      await api<void>(`/roles/${role.id}`, { method: "DELETE" });
      await load();
      await reloadLookups();
    } catch (error) {
      setApiError(errorMessage(error));
    }
  };

  const deletePermission = async (permission: GedPermission) => {
    if (
      !window.confirm(t("confirmDeletePermission", { name: permission.name }))
    )
      return;
    try {
      await api<void>(`/permissions/${permission.id}`, { method: "DELETE" });
      await load();
    } catch (error) {
      setApiError(errorMessage(error));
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
      {apiError && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300"
        >
          {apiError}
        </p>
      )}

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
          {canManage && (
            <Button onClick={isRoles ? openRoleCreate : openPermissionCreate}>
              <PlusIcon />
              {t(isRoles ? "addRole" : "addPermission")}
            </Button>
          )}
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
                        {t("permissionsCountLabel")} · {role.users_count}{" "}
                        {t("usersCountLabel")}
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
                            disabled={role.is_protected}
                            title={
                              role.is_protected ? t("protectedRole") : undefined
                            }
                            onClick={() => void deleteRole(role)}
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
                        {permission.roles_count} {t("rolesCountLabel")}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <Button
                            size="icon-sm"
                            variant="outline"
                            aria-label={t("edit")}
                            disabled={permission.is_system}
                            title={
                              permission.is_system
                                ? t("systemPermission")
                                : undefined
                            }
                            onClick={() => openPermissionEdit(permission)}
                          >
                            <PencilIcon />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="outline"
                            aria-label={t("delete")}
                            disabled={permission.is_system}
                            title={
                              permission.is_system
                                ? t("systemPermission")
                                : undefined
                            }
                            onClick={() => void deletePermission(permission)}
                          >
                            <TrashBinIcon className="text-red-500" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
              {(loading ||
                (isRoles ? roles.length : permissions.length) === 0) && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-5 py-12 text-center text-sm text-gray-500 dark:text-gray-400"
                  >
                    {loading ? t("loading") : t("empty")}
                  </td>
                </tr>
              )}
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
            onSubmit={(event) => void roleForm.handleSubmit(saveRole)(event)}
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
            onSubmit={(event) =>
              void permissionForm.handleSubmit(savePermission)(event)
            }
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
