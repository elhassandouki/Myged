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
import { useAuth } from "@/features/auth/use-auth";
import { useCan } from "@/features/auth/use-can";
import type { Permission } from "@/features/ged/api/types";
import { useLookups } from "@/features/ged/hooks/use-lookups";
import { useTranslations } from "@/i18n";
import { PencilIcon, PlusIcon, SearchIcon, TrashBinIcon } from "@/icons";
import {
  api,
  ApiError,
  errorMessage,
  type Paginated,
} from "@/services/api-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { GedUser } from "../types";

/**
 * Gestion des comptes : GET/POST/PUT/DELETE /api/users (permission users.manage).
 * Rôles et départements viennent de /api/lookups ; les permissions directes de
 * /api/permissions (visible si l'utilisateur a roles.manage).
 */
export default function UsersPage() {
  const t = useTranslations("organization.users");
  const can = useCan();
  const { user: currentUser } = useAuth();
  const { lookups, reload: reloadLookups } = useLookups();
  const departments = lookups.departments;
  const roles = lookups.roles;
  const [users, setUsers] = useState<GedUser[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [apiError, setApiError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState(-1);
  const loading = loadedKey !== reloadKey;
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<GedUser | null>(null);
  const defaultRoleId = String(
    roles.find((role) => role.name === "employe")?.id ?? roles[0]?.id ?? "",
  );
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [selectedPermissionIds, setSelectedPermissionIds] = useState<string[]>(
    [],
  );
  const canManagePermissions = can("roles.manage");
  const userSchema = z.object({
    name: z.string().trim().min(2, t("validationName")),
    email: z.string().trim().email(t("validationEmail")),
    phone: z.string().trim().max(20, t("validationPhone")),
    departmentId: z.string(),
    roleIds: z.array(z.string()).min(1, t("validationRole")),
    directPermissionIds: z.array(z.string()),
    status: z.enum(["active", "inactive"]),
    password: z.string().optional(),
  });
  type UserForm = z.infer<typeof userSchema>;
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<UserForm>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      departmentId: "",
      roleIds: [],
      directPermissionIds: [],
      status: "active",
      password: "",
    },
  });

  useEffect(() => {
    let active = true;
    api<Paginated<GedUser>>("/users", { query: { per_page: 500 } })
      .then(({ data }) => {
        if (active) {
          setUsers(data);
          setApiError("");
        }
      })
      .catch((error: unknown) => {
        if (active) setApiError(errorMessage(error));
      })
      .finally(() => {
        if (active) setLoadedKey(reloadKey);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (!canManagePermissions) return;
    let active = true;
    api<{ data: Permission[] }>("/permissions")
      .then(({ data }) => {
        if (active) setPermissions(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [canManagePermissions]);

  const departmentName = useCallback(
    (departmentId: number | null) =>
      departments.find((department) => department.id === departmentId)?.name ??
      t("noDepartment"),
    [departments, t],
  );
  const roleName = useCallback(
    (roleId: number) => {
      const name = roles.find((role) => role.id === roleId)?.name;
      if (!name) return t("missingRole");
      return ["admin", "archiviste", "employe", "lecteur"].includes(name)
        ? t(`roles.${name}`)
        : name;
    },
    [roles, t],
  );

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return users;
    return users.filter((user) =>
      [
        user.name,
        user.email,
        user.phone ?? "",
        departmentName(user.department_id),
        user.role_ids.map(roleName).join(" "),
      ]
        .join(" ")
        .toLocaleLowerCase()
        .includes(query),
    );
  }, [departmentName, roleName, search, users]);

  const emptyForm: UserForm = {
    name: "",
    email: "",
    phone: "",
    departmentId: "",
    roleIds: defaultRoleId ? [defaultRoleId] : [],
    directPermissionIds: [],
    status: "active",
    password: "",
  };
  const openCreate = () => {
    setEditing(null);
    setSelectedRoleIds(emptyForm.roleIds);
    setSelectedPermissionIds([]);
    reset(emptyForm);
    setDialogOpen(true);
  };
  const openEdit = (user: GedUser) => {
    setEditing(user);
    setSelectedRoleIds(user.role_ids.map(String));
    setSelectedPermissionIds(user.permission_ids.map(String));
    reset({
      name: user.name,
      email: user.email,
      phone: user.phone ?? "",
      departmentId: user.department_id?.toString() ?? "",
      roleIds: user.role_ids.map(String),
      directPermissionIds: user.permission_ids.map(String),
      status: user.is_active ? "active" : "inactive",
      password: "",
    });
    setDialogOpen(true);
  };

  const onSubmit = async (values: UserForm) => {
    if (!editing && (values.password?.length ?? 0) < 8) {
      setError("password", { message: t("validationPassword") });
      return;
    }
    if (editing && values.password && values.password.length < 8) {
      setError("password", { message: t("validationPassword") });
      return;
    }
    const payload = {
      name: values.name,
      email: values.email,
      phone: values.phone || null,
      department_id: values.departmentId ? Number(values.departmentId) : null,
      is_active: values.status === "active",
      role_ids: values.roleIds.map(Number),
      ...(canManagePermissions
        ? { permission_ids: values.directPermissionIds.map(Number) }
        : {}),
      ...(values.password ? { password: values.password } : {}),
    };
    try {
      await api<GedUser>(`/users${editing ? `/${editing.id}` : ""}`, {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      setApiError("");
      setDialogOpen(false);
      setReloadKey((key) => key + 1);
      await reloadLookups();
    } catch (error) {
      const fieldMap: Record<string, keyof UserForm> = {
        name: "name",
        email: "email",
        phone: "phone",
        password: "password",
        department_id: "departmentId",
        role_ids: "roleIds",
      };
      if (error instanceof ApiError && Object.keys(error.errors).length) {
        for (const [field, messages] of Object.entries(error.errors)) {
          const formField = fieldMap[field.split(".")[0]];
          if (formField) setError(formField, { message: messages[0] });
          else setApiError(messages[0]);
        }
      } else {
        setApiError(errorMessage(error));
      }
    }
  };

  const deleteUser = async (user: GedUser) => {
    if (!window.confirm(t("confirmDelete", { name: user.name }))) return;
    try {
      await api<void>(`/users/${user.id}`, { method: "DELETE" });
      setUsers((current) => current.filter((item) => item.id !== user.id));
      setApiError("");
      await reloadLookups();
    } catch (error) {
      // 409 : l'utilisateur possède des documents / dossiers / versions (clés RESTRICT)
      setApiError(
        error instanceof ApiError && error.status === 409
          ? t("hasDependents")
          : errorMessage(error),
      );
    }
  };

  const toggleId = (
    field: "roleIds" | "directPermissionIds",
    currentValues: string[],
    value: string,
  ) => {
    const next = currentValues.includes(value)
      ? currentValues.filter((item) => item !== value)
      : [...currentValues, value];
    if (field === "roleIds") setSelectedRoleIds(next);
    else setSelectedPermissionIds(next);
    setValue(field, next, { shouldDirty: true, shouldValidate: true });
  };

  return (
    <div>
      <PageMeta title={t("title")} description={t("description")} />
      <PageBreadcrumb pageTitle={t("title")} />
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
              {t("title")}
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {t("description")}
            </p>
          </div>
          <Button onClick={openCreate}>
            <PlusIcon />
            {t("add")}
          </Button>
        </div>
        <div className="border-b border-gray-100 p-5 dark:border-gray-800">
          <div className="relative w-full sm:max-w-sm">
            <SearchIcon className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("search")}
              className="ps-9"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100 dark:divide-gray-800">
            <thead className="bg-gray-50 dark:bg-gray-900/40">
              <tr>
                {[
                  "name",
                  "email",
                  "department",
                  "role",
                  "status",
                  "actions",
                ].map((key) => (
                  <th
                    key={key}
                    className="px-5 py-3 text-start text-xs font-medium text-gray-500 uppercase dark:text-gray-400"
                  >
                    {t(key)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {filteredUsers.map((user) => (
                <tr key={user.id}>
                  <td className="px-5 py-4 text-sm font-medium text-gray-800 dark:text-white/90">
                    <div>{user.name}</div>
                    {user.phone && (
                      <div className="mt-1 text-xs font-normal text-gray-500 dark:text-gray-400">
                        {user.phone}
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-4 text-sm text-gray-700 dark:text-gray-300">
                    {user.email}
                  </td>
                  <td className="px-5 py-4 text-sm text-gray-700 dark:text-gray-300">
                    {departmentName(user.department_id)}
                  </td>
                  <td className="px-5 py-4 text-sm text-gray-700 dark:text-gray-300">
                    <div className="flex max-w-64 flex-wrap gap-1.5">
                      {user.role_ids.map((roleId) => (
                        <span
                          key={roleId}
                          className="rounded-full bg-brand-50 px-2.5 py-1 text-xs text-brand-700 dark:bg-brand-500/10 dark:text-brand-300"
                        >
                          {roleName(roleId)}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${user.is_active ? "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400" : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"}`}
                    >
                      {t(user.is_active ? "active" : "inactive")}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <Button
                        size="icon-sm"
                        variant="outline"
                        aria-label={t("edit")}
                        onClick={() => openEdit(user)}
                      >
                        <PencilIcon />
                      </Button>
                      {user.id !== currentUser?.id && (
                        <Button
                          size="icon-sm"
                          variant="outline"
                          aria-label={t("delete")}
                          onClick={() => void deleteUser(user)}
                        >
                          <TrashBinIcon className="text-red-500" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredUsers.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader className="pe-10">
            <DialogTitle>
              {editing ? t("editTitle") : t("createTitle")}
            </DialogTitle>
            <DialogDescription>{t("formDescription")}</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-4"
            noValidate
          >
            <Field data-invalid={Boolean(errors.name)}>
              <FieldLabel>{t("name")}</FieldLabel>
              <Input
                {...register("name")}
                aria-invalid={Boolean(errors.name)}
              />
              <FieldError errors={[errors.name]} />
            </Field>
            <Field data-invalid={Boolean(errors.email)}>
              <FieldLabel>{t("email")}</FieldLabel>
              <Input
                type="email"
                {...register("email")}
                aria-invalid={Boolean(errors.email)}
              />
              <FieldError errors={[errors.email]} />
            </Field>
            <Field data-invalid={Boolean(errors.phone)}>
              <FieldLabel>{t("phone")}</FieldLabel>
              <Input type="tel" {...register("phone")} />
              <FieldError errors={[errors.phone]} />
            </Field>
            <Field>
              <FieldLabel>{t("department")}</FieldLabel>
              <select
                {...register("departmentId")}
                className="h-11 w-full rounded-[10px] border border-gray-300 bg-white px-4 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                <option value="">{t("noDepartment")}</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </Field>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {t("role")}
              </legend>
              <div className="grid grid-cols-1 gap-2 rounded-xl border border-gray-200 p-3 sm:grid-cols-2 dark:border-gray-700">
                {roles.map((role) => (
                  <label
                    key={role.id}
                    className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300"
                  >
                    <input
                      type="checkbox"
                      checked={selectedRoleIds.includes(String(role.id))}
                      onChange={() =>
                        toggleId("roleIds", selectedRoleIds, String(role.id))
                      }
                      className="size-4 accent-brand-500"
                    />
                    {roleName(role.id)}
                  </label>
                ))}
              </div>
              {errors.roleIds?.message && (
                <p className="text-sm text-red-500">{errors.roleIds.message}</p>
              )}
            </fieldset>
            {canManagePermissions && (
              <details className="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                <summary className="cursor-pointer text-sm font-medium text-gray-700 dark:text-gray-300">
                  {t("directPermissions")}
                </summary>
                <p className="my-2 text-xs text-gray-500 dark:text-gray-400">
                  {t("directPermissionsHint")}
                </p>
                <div className="max-h-48 space-y-2 overflow-y-auto">
                  {permissions.map((permission) => (
                    <label
                      key={permission.id}
                      className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300"
                    >
                      <input
                        type="checkbox"
                        checked={selectedPermissionIds.includes(
                          String(permission.id),
                        )}
                        onChange={() =>
                          toggleId(
                            "directPermissionIds",
                            selectedPermissionIds,
                            String(permission.id),
                          )
                        }
                        className="size-4 accent-brand-500"
                      />
                      <span className="font-mono text-xs">
                        {permission.name}
                      </span>
                    </label>
                  ))}
                </div>
              </details>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel>{t("status")}</FieldLabel>
                <select
                  {...register("status")}
                  className="h-11 w-full rounded-[10px] border border-gray-300 bg-white px-4 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                >
                  <option value="active">{t("active")}</option>
                  <option value="inactive">{t("inactive")}</option>
                </select>
              </Field>
              <Field data-invalid={Boolean(errors.password)}>
                <FieldLabel>{t("password")}</FieldLabel>
                <Input
                  type="password"
                  autoComplete="new-password"
                  {...register("password")}
                  aria-invalid={Boolean(errors.password)}
                />
                <FieldError errors={[errors.password]} />
              </Field>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t(editing ? "passwordEditHint" : "passwordCreateHint")}
            </p>
            <DialogFooter className="mx-0 mb-0 p-0 pt-2">
              <Button
                variant="outline"
                type="button"
                onClick={() => setDialogOpen(false)}
              >
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {editing ? t("save") : t("create")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
