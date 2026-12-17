/**
 * Attribution des accès d'un utilisateur, en deux temps et sur un seul écran :
 *  1. des cartes de rôles (recherche si la liste est longue) ;
 *  2. une matrice « module × action » qui montre ce que les rôles choisis
 *     accordent (cases grisées) et permet d'ajouter des autorisations directes.
 * Remplace les listes de cases à cocher et les listes déroulantes.
 */
import type { Permission } from "@/features/ged/api/types";
import { CheckIcon, SearchIcon } from "@/icons";
import { useTranslations } from "@/i18n";
import { useMemo, useState } from "react";

/** Regroupement des 20 permissions de RolePermissionSeeder par module. */
const MODULES: {
  key: string;
  actions: [permission: string, action: string][];
}[] = [
  {
    key: "documents",
    actions: [
      ["documents.view", "view"],
      ["documents.create", "create"],
      ["documents.update", "update"],
      ["documents.delete", "delete"],
      ["documents.download", "download"],
      ["documents.share", "share"],
      ["documents.archive", "archive"],
      ["documents.restore", "restore"],
      ["documents.force-delete", "forceDelete"],
      ["documents.view-all", "viewAll"],
    ],
  },
  {
    key: "folders",
    actions: [
      ["folders.view", "view"],
      ["folders.create", "create"],
      ["folders.update", "update"],
      ["folders.delete", "delete"],
    ],
  },
  { key: "categories", actions: [["categories.manage", "manage"]] },
  { key: "tags", actions: [["tags.manage", "manage"]] },
  { key: "departments", actions: [["departments.manage", "manage"]] },
  { key: "users", actions: [["users.manage", "manage"]] },
  { key: "roles", actions: [["roles.manage", "manage"]] },
  { key: "activityLogs", actions: [["activity-logs.view", "view"]] },
];

const KNOWN = new Set(
  MODULES.flatMap((module) => module.actions.map(([name]) => name)),
);

export default function RoleAccessPicker({
  roles,
  roleLabel,
  selectedRoleIds,
  onRolesChange,
  permissions,
  rolePermissions,
  directIds,
  onDirectChange,
  canEditDirect,
  error,
}: {
  roles: { id: number; name: string }[];
  roleLabel: (id: number) => string;
  selectedRoleIds: string[];
  onRolesChange: (ids: string[]) => void;
  /** Toutes les permissions (vide si l'utilisateur courant n'a pas roles.manage) */
  permissions: Permission[];
  /** Permissions de chaque rôle (id du rôle → ids des permissions) */
  rolePermissions: Record<number, number[]>;
  directIds: string[];
  onDirectChange: (ids: string[]) => void;
  canEditDirect: boolean;
  error?: string;
}) {
  const t = useTranslations("organization.access");
  const [search, setSearch] = useState("");

  const byName = useMemo(
    () =>
      new Map(permissions.map((permission) => [permission.name, permission])),
    [permissions],
  );
  const adminRole = roles.find((role) => role.name === "admin");
  const isAdmin = adminRole
    ? selectedRoleIds.includes(String(adminRole.id))
    : false;

  /** Permission → rôles choisis qui l'accordent */
  const grantedBy = useMemo(() => {
    const map = new Map<number, string[]>();
    for (const roleId of selectedRoleIds) {
      for (const permissionId of rolePermissions[Number(roleId)] ?? []) {
        map.set(permissionId, [
          ...(map.get(permissionId) ?? []),
          roleLabel(Number(roleId)),
        ]);
      }
    }
    return map;
  }, [selectedRoleIds, rolePermissions, roleLabel]);

  const toggleRole = (id: string) =>
    onRolesChange(
      selectedRoleIds.includes(id)
        ? selectedRoleIds.filter((item) => item !== id)
        : [...selectedRoleIds, id],
    );

  const toggleDirect = (id: string) =>
    onDirectChange(
      directIds.includes(id)
        ? directIds.filter((item) => item !== id)
        : [...directIds, id],
    );

  const q = search.trim().toLocaleLowerCase();
  const shownRoles = roles.filter(
    (role) =>
      !q ||
      roleLabel(role.id).toLocaleLowerCase().includes(q) ||
      role.name.includes(q),
  );
  const others = permissions.filter(
    (permission) => !KNOWN.has(permission.name),
  );
  const modules = [
    ...MODULES,
    ...(others.length
      ? [
          {
            key: "others",
            actions: others.map((p) => [p.name, p.name] as [string, string]),
          },
        ]
      : []),
  ];
  const hasMatrix = permissions.length > 0;
  const directCount = directIds.length;

  return (
    <div className="space-y-4">
      {/* 1. Rôles */}
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {t("rolesTitle")} <span className="text-red-500">*</span>
        </legend>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {t("rolesHint")}
        </p>
        {roles.length > 6 && (
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("searchRole")}
              className="h-10 w-full rounded-lg border border-gray-300 bg-transparent ps-9 pe-3 text-sm dark:border-gray-700 dark:text-white/90"
            />
          </div>
        )}
        <div className="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
          {shownRoles.map((role) => {
            const id = String(role.id);
            const selected = selectedRoleIds.includes(id);
            const count = rolePermissions[role.id]?.length;
            return (
              <button
                key={role.id}
                type="button"
                role="checkbox"
                aria-checked={selected}
                onClick={() => toggleRole(id)}
                className={`relative rounded-xl border p-3 text-start transition ${
                  selected
                    ? "border-brand-500 bg-brand-50 ring-2 ring-brand-500/20 dark:bg-brand-500/10"
                    : "border-gray-200 hover:border-gray-300 dark:border-gray-700 dark:hover:border-gray-600"
                }`}
              >
                <span
                  className={`absolute end-3 top-3 flex size-5 items-center justify-center rounded-full border ${
                    selected
                      ? "border-brand-500 bg-brand-500 text-white"
                      : "border-gray-300 dark:border-gray-600"
                  }`}
                >
                  {selected && <CheckIcon className="size-3" />}
                </span>
                <span className="block pe-7 text-sm font-semibold text-gray-800 dark:text-white/90">
                  {roleLabel(role.id)}
                </span>
                <span className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">
                  {t(`roleDescriptions.${role.name}`, {
                    defaultValue: t("customRole"),
                  })}
                </span>
                {count !== undefined && (
                  <span className="mt-2 inline-block rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                    {t("permissionCount", { count })}
                  </span>
                )}
              </button>
            );
          })}
          {shownRoles.length === 0 && (
            <p className="text-sm text-gray-500">{t("noRole")}</p>
          )}
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
      </fieldset>

      {/* 2. Matrice des droits */}
      {hasMatrix && (
        <section className="rounded-xl border border-gray-200 dark:border-gray-700">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-4 py-3 dark:border-gray-700">
            <div>
              <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
                {t("matrixTitle")}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {canEditDirect ? t("matrixHint") : t("matrixReadOnly")}
              </p>
            </div>
            {directCount > 0 && (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
                {t("directCount", { count: directCount })}
              </span>
            )}
          </header>
          {adminRole && (
            <label className="flex cursor-pointer items-center justify-between gap-3 border-b border-gray-100 px-4 py-3 dark:border-gray-800">
              <span>
                <span className="block text-sm font-medium text-gray-800 dark:text-white/90">
                  {t("adminAccess")}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {t("adminAccessHint")}
                </span>
              </span>
              <span className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                <input
                  type="checkbox"
                  checked={isAdmin}
                  onChange={() => toggleRole(String(adminRole.id))}
                  className="size-4 accent-brand-500"
                />
                {t("selectAll")}
              </span>
            </label>
          )}
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {modules.map((module) => (
              <div
                key={module.key}
                className="grid grid-cols-1 gap-2 px-4 py-3 sm:grid-cols-[10rem_1fr]"
              >
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {t(`modules.${module.key}`, { defaultValue: module.key })}
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-2">
                  {module.actions.map(([name, action]) => {
                    const permission = byName.get(name);
                    if (!permission) return null;
                    const id = String(permission.id);
                    const fromRoles = isAdmin
                      ? [roleLabel(adminRole!.id)]
                      : grantedBy.get(permission.id);
                    const direct = directIds.includes(id);
                    const locked = Boolean(fromRoles?.length);
                    return (
                      <label
                        key={name}
                        title={
                          locked
                            ? t("grantedBy", { roles: fromRoles!.join(", ") })
                            : name
                        }
                        className={`flex items-center gap-1.5 text-sm ${
                          locked
                            ? "text-gray-800 dark:text-white/90"
                            : direct
                              ? "font-medium text-amber-700 dark:text-amber-400"
                              : "text-gray-500 dark:text-gray-400"
                        } ${!locked && canEditDirect ? "cursor-pointer" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={locked || direct}
                          disabled={locked || !canEditDirect}
                          onChange={() => toggleDirect(id)}
                          className="size-4 accent-brand-500 disabled:opacity-60"
                        />
                        {t(`actions.${action}`, { defaultValue: action })}
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <footer className="flex flex-wrap gap-4 border-t border-gray-200 px-4 py-2 text-[11px] text-gray-500 dark:border-gray-700 dark:text-gray-400">
            <span className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked
                readOnly
                disabled
                className="size-3 accent-brand-500 opacity-60"
              />
              {t("legendRole")}
            </span>
            <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
              <input
                type="checkbox"
                checked
                readOnly
                className="size-3 accent-brand-500"
              />
              {t("legendDirect")}
            </span>
          </footer>
        </section>
      )}
    </div>
  );
}
