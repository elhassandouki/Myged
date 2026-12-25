/**
 * Page CRUD générique des ressources GED (documents, versions, dossiers,
 * catégories, tags, partages, liens publics, demandes d'accès, favoris,
 * commentaires, journal, notifications), branchée sur l'API Laravel.
 *
 * La mise en page (en-tête, recherche, corbeille, explorateur de dossiers,
 * tableau, formulaire en boîte de dialogue) reprend celle déjà en place ;
 * seule la couche de données (auparavant localStorage) a été remplacée.
 */
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { PageMeta } from "@/components/shared/page-meta";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/use-auth";
import { useCan } from "@/features/auth/use-can";
import {
  AlertMessage,
  EmptyState,
  PaginationBar,
  selectClassName,
  ValueBadge,
} from "@/features/ged/components/ged-ui";
import DatePicker from "@/features/ged/components/date-picker";
import MultiSelectFilter from "@/features/ged/components/multi-select-filter";
import ResourceFormDialog from "@/features/ged/components/resource-form-dialog";
import ShareDialog from "@/features/ged/components/share-dialog";
import { TagChip } from "@/features/ged/components/tag-picker";
import type { Tag } from "@/features/ged/api/types";
import { useLookups } from "@/features/ged/hooks/use-lookups";
import {
  asText,
  formatBytes,
  formatDate,
  formatDateTime,
  isIsoDate,
} from "@/features/ged/utils/format";
import {
  labelOf,
  relationLabel,
  relationOptions,
} from "@/features/ged/utils/relations";
import { useTranslations } from "@/i18n";
import {
  ArchiveIcon,
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  DownloadIcon,
  EyeIcon,
  FileIcon,
  FolderIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  ShareIcon,
  TrashBinIcon,
  XIcon,
} from "@/icons";
import {
  api,
  apiDownload,
  apiOpenInNewTab,
  errorMessage,
} from "@/services/api-client";
import {
  Fragment,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  getResourceApi,
  lookupBackedResources,
  type FormRecordValues,
} from "./resource-api";
import {
  getResourceDefinition,
  type ColumnDisplay,
  type ResourceKey,
  type ResourceRecord,
} from "./resource-data";

interface RowAction {
  key: string;
  label: string;
  icon: ReactNode;
  onClick: () => void;
  tone?: "danger" | "success";
}

export default function ResourcePage({ resource }: { resource: ResourceKey }) {
  const t = useTranslations("ged");
  const can = useCan();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { lookups, reload: reloadLookups } = useLookups();
  const config = getResourceDefinition(resource);
  const resourceApi = getResourceApi(resource);

  const [records, setRecords] = useState<ResourceRecord[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loadedKey, setLoadedKey] = useState("");
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [serverQuery, setServerQuery] = useState(
    () => searchParams.get("q") ?? "",
  );
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [showTrash, setShowTrash] = useState(
    () => searchParams.get("trash") === "1",
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ResourceRecord | null>(null);
  const [initialValues, setInitialValues] = useState<Record<string, string>>(
    {},
  );
  const [shareFolder, setShareFolder] = useState<ResourceRecord | null>(null);
  const [activeFolderId, setActiveFolderId] = useState<number | string | null>(
    null,
  );
  const [reloadKey, setReloadKey] = useState(0);

  // Recherche serveur (documents, journal) : on attend la fin de la frappe.
  useEffect(() => {
    if (!config.serverSearch) return;
    const timer = setTimeout(() => {
      setServerQuery(query.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [query, config.serverSearch]);

  // Recherche lancée depuis l'en-tête (/documents?q=...) : on suit le paramètre d'URL.
  const headerQuery = searchParams.get("q");
  const [lastHeaderQuery, setLastHeaderQuery] = useState(headerQuery);
  if (headerQuery !== lastHeaderQuery) {
    setLastHeaderQuery(headerQuery);
    if (headerQuery !== null) setQuery(headerQuery);
  }

  // Clé de la requête courante : tant que la réponse correspondante n'est pas arrivée, on affiche « Chargement ».
  const requestKey = JSON.stringify({
    page,
    serverQuery,
    showTrash,
    filters,
    reloadKey,
  });
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let active = true;
    resourceApi
      .list({
        page,
        q: serverQuery,
        trashed: showTrash && resource === "documents",
        filters,
      })
      .then((result) => {
        if (!active) return;
        setRecords(result.records);
        setLastPage(result.lastPage);
        setTotal(result.total);
        setLoadError("");
        if (result.page !== page) setPage(result.page);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(errorMessage(error));
      })
      .finally(() => {
        if (active) setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [
    resourceApi,
    resource,
    page,
    serverQuery,
    showTrash,
    filters,
    reloadKey,
    requestKey,
  ]);

  // Change un ou plusieurs filtres (valeur vide = filtre retiré) et revient à la page 1
  const updateFilters = (changes: Record<string, string>) => {
    setFilters((current) => {
      const next = { ...current };
      for (const [key, value] of Object.entries(changes)) {
        if (value) next[key] = value;
        else delete next[key];
      }
      return next;
    });
    setPage(1);
  };

  const refresh = useCallback(async () => {
    setReloadKey((key) => key + 1);
    if (lookupBackedResources.has(resource)) await reloadLookups();
  }, [resource, reloadLookups]);

  const run = async (action: () => Promise<unknown>, success?: string) => {
    try {
      await action();
      setLoadError("");
      if (success) setNotice(success);
      await refresh();
    } catch (error) {
      setNotice("");
      setLoadError(errorMessage(error));
    }
  };

  // ------------------------------------------------------------------
  // Droits d'affichage (le backend reste l'autorité)
  // ------------------------------------------------------------------
  const canCreate =
    config.canCreate !== false &&
    !config.readOnly &&
    !!resourceApi.create &&
    can(config.permissions?.create);
  const isMine = (record: ResourceRecord) =>
    user !== null && Number(record.user_id) === user.id;

  /** Droit renvoyé par l'API pour un document (absent = on laisse le backend trancher). */
  const rightOf = (
    record: ResourceRecord,
    right: "update" | "delete" | "download" | "share",
  ): boolean => {
    const rights = record.can as Record<string, boolean> | undefined;
    return rights?.[right] ?? true;
  };

  const canEditRecord = (record: ResourceRecord): boolean => {
    if (
      config.readOnly ||
      config.canEdit === false ||
      !resourceApi.update ||
      record.deleted_at
    )
      return false;
    if (!can(config.permissions?.update)) return false;
    // Droits réels sur CE document (partage en lecture = pas de modification)
    if (resource === "documents")
      return record.status !== "archived" && rightOf(record, "update");
    if (resource === "comments") return isMine(record);
    return true;
  };

  const canDeleteRecord = (record: ResourceRecord): boolean => {
    if (
      config.readOnly ||
      config.canDelete === false ||
      !resourceApi.remove ||
      record.deleted_at
    )
      return false;
    if (!can(config.permissions?.delete)) return false;
    if (resource === "documents") return rightOf(record, "delete");
    if (resource === "comments") {
      const document = record.document as { user_id?: number } | undefined;
      return (
        isMine(record) ||
        document?.user_id === user?.id ||
        can("documents.view-all")
      );
    }
    if (resource === "accessRequests")
      return (
        (isMine(record) && record.status === "pending") ||
        record.can_review === true
      );
    return true;
  };

  // ------------------------------------------------------------------
  // Actions
  // ------------------------------------------------------------------
  const openCreate = () => {
    setEditing(null);
    setInitialValues(
      resource === "folders" && activeFolderId !== null
        ? { parent_id: String(activeFolderId) }
        : {},
    );
    setDialogOpen(true);
  };

  const openEdit = (record: ResourceRecord) => {
    setEditing(record);
    setInitialValues({});
    setDialogOpen(true);
  };

  const saveRecord = async (values: FormRecordValues, file: File | null) => {
    if (editing) await resourceApi.update?.(editing, values, file);
    else await resourceApi.create?.(values, file);
    setNotice(t(editing ? "savedNotice" : "createdNotice"));
    setLoadError("");
    await refresh();
  };

  const deleteRecord = (record: ResourceRecord) => {
    const label = recordLabel(record);
    const message =
      resource === "documents" || resource === "folders"
        ? t("confirmTrash", { name: label })
        : t("confirmDelete", { name: label });
    if (!window.confirm(message)) return;
    void run(() => resourceApi.remove!(record), t("deletedNotice"));
  };

  const restoreRecord = (record: ResourceRecord) =>
    void run(() => resourceApi.restore!(record), t("restoredNotice"));

  const forceDeleteRecord = (record: ResourceRecord) => {
    if (!window.confirm(t("confirmForceDelete", { name: recordLabel(record) })))
      return;
    void run(() => resourceApi.forceDelete!(record), t("deletedNotice"));
  };

  const reviewRequest = (
    record: ResourceRecord,
    decision: "approve" | "reject",
  ) => {
    const response = window.prompt(
      t(decision === "approve" ? "approvePrompt" : "rejectPrompt"),
      "",
    );
    if (response === null) return;
    void run(
      () =>
        api(`/access-requests/${record.id}/${decision}`, {
          method: "POST",
          body: JSON.stringify({ response: response || null }),
        }),
      t(decision === "approve" ? "approvedNotice" : "rejectedNotice"),
    );
  };

  const markAllNotificationsRead = () =>
    void run(
      () => api("/notifications/read-all", { method: "POST" }),
      t("notificationsReadNotice"),
    );

  const rowActions = (record: ResourceRecord): RowAction[] => {
    const actions: RowAction[] = [];
    const documentId = Number(
      resource === "documents"
        ? record.id
        : (record.document_id ??
            (record.data as { document_id?: number } | undefined)
              ?.document_id ??
            0),
    );
    const openDocument = () => void navigate(`/documents/${documentId}`);

    switch (resource) {
      case "documents":
        if (!record.deleted_at) {
          actions.push({
            key: "view",
            label: t("open"),
            icon: <EyeIcon />,
            onClick: openDocument,
          });
          if (rightOf(record, "download"))
            actions.push({
              key: "download",
              label: t("download"),
              icon: <DownloadIcon />,
              onClick: () =>
                void apiDownload(`/documents/${record.id}/download`).catch(
                  (e: unknown) => setLoadError(errorMessage(e)),
                ),
            });
        }
        break;
      case "documentVersions":
        actions.push({
          key: "preview",
          label: t("preview"),
          icon: <EyeIcon />,
          onClick: () =>
            void apiOpenInNewTab(
              `/documents/${asText(record.document_id)}/preview`,
              { version: Number(record.version_number) },
            ).catch((e: unknown) => setLoadError(errorMessage(e))),
        });
        actions.push({
          key: "download",
          label: t("download"),
          icon: <DownloadIcon />,
          onClick: () =>
            void apiDownload(
              `/documents/${asText(record.document_id)}/download`,
              { version: Number(record.version_number) },
            ).catch((e: unknown) => setLoadError(errorMessage(e))),
        });
        break;
      case "shareLinks":
        actions.push({
          key: "copy",
          label: t("copyLink"),
          icon: <CopyIcon />,
          onClick: () =>
            void navigator.clipboard
              .writeText(asText(record.url))
              .then(() => setNotice(t("linkCopied"))),
        });
        break;
      case "accessRequests":
        if (record.can_review) {
          actions.push({
            key: "approve",
            label: t("approve"),
            icon: <CheckIcon />,
            tone: "success",
            onClick: () => reviewRequest(record, "approve"),
          });
          actions.push({
            key: "reject",
            label: t("reject"),
            icon: <XIcon />,
            tone: "danger",
            onClick: () => reviewRequest(record, "reject"),
          });
        }
        break;
      case "notifications":
        if (!record.read_at)
          actions.push({
            key: "read",
            label: t("markAsRead"),
            icon: <CheckIcon />,
            onClick: () =>
              void run(() =>
                api(`/notifications/${asText(record.id)}/read`, {
                  method: "POST",
                }),
              ),
          });
        break;
    }
    if (
      ["favorites", "comments", "shares", "notifications"].includes(resource) &&
      documentId > 0
    ) {
      actions.unshift({
        key: "open",
        label: t("open"),
        icon: <EyeIcon />,
        onClick: openDocument,
      });
    }
    return actions;
  };

  // ------------------------------------------------------------------
  // Affichage
  // ------------------------------------------------------------------
  function recordLabel(record: ResourceRecord): string {
    if (resource === "documents" || record.reference)
      return labelOf("documents", record);
    const document = record.document as Record<string, unknown> | undefined;
    if (document) return labelOf("documents", document);
    return asText(record.name ?? record.title ?? record.id);
  }

  const renderCell = (record: ResourceRecord, column: string): ReactNode => {
    const display: ColumnDisplay = config.display?.[column] ?? {};
    const value = record[column];

    if (display.nested) {
      const nested = record[display.nested] as
        Record<string, unknown> | null | undefined;
      if (nested && display.relation) return labelOf(display.relation, nested);
    }
    if (display.relation)
      return value === null || value === undefined
        ? "—"
        : relationLabel(lookups, display.relation, value);

    if (
      display.emptyLabel &&
      (value === null || value === undefined || value === "")
    )
      return (
        <span className="text-gray-500 dark:text-gray-400">
          {t(display.emptyLabel)}
        </span>
      );

    switch (display.format) {
      case "tags": {
        const tags = Array.isArray(value) ? (value as Tag[]) : [];
        return tags.length ? (
          <span className="flex max-w-56 flex-wrap gap-1">
            {tags.map((tag) => (
              <TagChip key={tag.id} tag={tag} />
            ))}
          </span>
        ) : (
          "—"
        );
      }
      case "badge":
        return <ValueBadge field={column} value={value} />;
      case "datetime":
        return formatDateTime(value as string | null);
      case "date":
        return formatDate(value as string | null);
      case "bytes":
        return formatBytes(Number(value));
      case "boolean":
        return value ? (
          <Badge variant="light" color="success" size="sm">
            {t("yes")}
          </Badge>
        ) : (
          <Badge variant="light" color="gray" size="sm">
            {t("no")}
          </Badge>
        );
      case "color":
        return (
          <span className="inline-flex items-center gap-2">
            <span
              className="size-4 rounded border border-gray-200 dark:border-gray-700"
              style={{ backgroundColor: asText(value) }}
            />
            {asText(value, "—")}
          </span>
        );
      case "url":
        return (
          <a
            href={asText(value)}
            target="_blank"
            rel="noreferrer"
            className="break-all text-brand-600 hover:underline dark:text-brand-400"
          >
            {asText(value)}
          </a>
        );
    }
    if (value === null || value === undefined || value === "") return "—";
    if (isIsoDate(value)) return formatDateTime(value);
    if (Array.isArray(value)) return value.join(", ");
    return asText(value);
  };

  // Recherche locale pour les ressources non paginées côté serveur
  const visibleRecords =
    config.softDeletes && resource !== "documents"
      ? records.filter((record) => Boolean(record.deleted_at) === showTrash)
      : records;
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filteredRecords =
    config.serverSearch || !normalizedQuery
      ? visibleRecords
      : visibleRecords.filter((record) =>
          config.columns
            .map((column) => {
              const cell = renderCell(record, column);
              return typeof cell === "string" ? cell : asText(record[column]);
            })
            .join(" ")
            .toLocaleLowerCase()
            .includes(normalizedQuery),
        );

  // Explorateur de dossiers
  const activeFolder =
    resource === "folders"
      ? records.find((record) => String(record.id) === String(activeFolderId))
      : undefined;
  const folderChildren =
    resource === "folders"
      ? showTrash
        ? filteredRecords
        : filteredRecords.filter(
            (record) => asText(record.parent_id) === asText(activeFolderId),
          )
      : [];
  const folderDocuments =
    resource === "folders" && !showTrash
      ? lookups.documents.filter(
          (document) =>
            asText(document.folder_id) === asText(activeFolderId) &&
            activeFolderId !== null,
        )
      : [];
  const canShareFolder = (folder: ResourceRecord) =>
    can("documents.share") && (isMine(folder) || can("documents.view-all"));

  const visibleFilters = (config.filters ?? []).filter((filter) =>
    can(filter.permission),
  );
  const hasActionsColumn = !config.readOnly;
  const resourceTitle = t(`resources.${resource}.title`);

  const renderActions = (record: ResourceRecord) => {
    const extra = rowActions(record);
    return (
      <div className="flex flex-nowrap items-center gap-2">
        {extra.map((action) => (
          <Button
            key={action.key}
            size="icon-sm"
            variant="outline"
            aria-label={action.label}
            title={action.label}
            onClick={action.onClick}
            className={
              action.tone === "danger"
                ? "text-red-500"
                : action.tone === "success"
                  ? "text-green-600"
                  : undefined
            }
          >
            {action.icon}
          </Button>
        ))}
        {record.deleted_at ? (
          <>
            {resourceApi.restore &&
              can(
                resource === "documents"
                  ? "documents.restore"
                  : config.permissions?.delete,
              ) && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => restoreRecord(record)}
                >
                  <ArchiveIcon />
                  {t("restore")}
                </Button>
              )}
            {resourceApi.forceDelete && can("documents.force-delete") && (
              <Button
                size="sm"
                variant="outline"
                className="text-red-500"
                onClick={() => forceDeleteRecord(record)}
              >
                <TrashBinIcon />
                {t("forceDelete")}
              </Button>
            )}
          </>
        ) : (
          <>
            {canEditRecord(record) && (
              <Button
                size="icon-sm"
                variant="outline"
                aria-label={t("edit")}
                title={t("edit")}
                onClick={() => openEdit(record)}
              >
                <PencilIcon />
              </Button>
            )}
            {canDeleteRecord(record) && (
              <Button
                size="icon-sm"
                variant="outline"
                aria-label={t("delete")}
                title={t("delete")}
                onClick={() => deleteRecord(record)}
              >
                <TrashBinIcon className="text-red-500" />
              </Button>
            )}
          </>
        )}
      </div>
    );
  };

  return (
    <div>
      <PageMeta
        title={resourceTitle}
        description={t(`resources.${resource}.description`)}
      />
      <PageBreadcrumb pageTitle={resourceTitle} />
      <AlertMessage onClose={() => setLoadError("")}>{loadError}</AlertMessage>
      <AlertMessage tone="success" onClose={() => setNotice("")}>
        {notice}
      </AlertMessage>

      <section className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800">
          <div>
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              {resourceTitle}
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {t(`resources.${resource}.description`)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {resource === "notifications" && (
              <Button variant="outline" onClick={markAllNotificationsRead}>
                <CheckIcon />
                {t("markAllAsRead")}
              </Button>
            )}
            {canCreate && (
              <Button onClick={openCreate}>
                <PlusIcon />
                {t(resource === "accessRequests" ? "requestAccess" : "add")}
              </Button>
            )}
          </div>
        </div>

        <div className="border-b border-gray-100 p-5 dark:border-gray-800">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              {(config.fields.length > 0 || config.serverSearch) && (
                <div className="relative w-full sm:max-w-sm">
                  <SearchIcon className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t(
                      config.serverSearch ? "searchServer" : "search",
                    )}
                    className="ps-9"
                  />
                </div>
              )}
              {visibleFilters.map((filter) =>
                filter.kind === "multi" && filter.relation ? (
                  <MultiSelectFilter
                    key={filter.key}
                    ariaLabel={t(`fields.${filter.key}`)}
                    allLabel={t(`filters.all.${filter.key}`, {
                      defaultValue: t("filters.any"),
                    })}
                    options={relationOptions(lookups, filter.relation).map(
                      (option) => ({
                        id: String(option.id),
                        label: option.label,
                        color:
                          filter.relation === "tags"
                            ? asText(
                                lookups.tags.find((tag) => tag.id === option.id)
                                  ?.color,
                              )
                            : null,
                      }),
                    )}
                    selected={(filters[filter.key] ?? "")
                      .split(",")
                      .filter(Boolean)}
                    match={
                      filter.matchKey && filters[filter.matchKey] === "any"
                        ? "any"
                        : "all"
                    }
                    onChange={(next) =>
                      updateFilters({ [filter.key]: next.join(",") })
                    }
                    onMatchChange={(mode) =>
                      filter.matchKey &&
                      updateFilters({
                        [filter.matchKey]: mode === "any" ? "any" : "",
                      })
                    }
                    className="sm:w-52"
                  />
                ) : (
                  <Fragment key={filter.key}>
                    <select
                      aria-label={t(`fields.${filter.key}`)}
                      value={filters[filter.key] ?? ""}
                      onChange={(event) => {
                        const value = event.target.value;
                        updateFilters(
                          filter.kind === "period" && value !== "custom"
                            ? {
                                [filter.key]: value,
                                date_from: "",
                                date_to: "",
                              }
                            : { [filter.key]: value },
                        );
                      }}
                      className={`${selectClassName} ${filter.kind === "period" ? "sm:w-56" : "sm:w-48"}`}
                    >
                      <option value="">
                        {filter.allLabel
                          ? t(filter.allLabel)
                          : t(`filters.all.${filter.key}`, {
                              defaultValue: t("filters.any"),
                            })}
                      </option>
                      {filter.relation
                        ? relationOptions(lookups, filter.relation).map(
                            (option) => (
                              <option
                                key={option.id}
                                value={
                                  filter.valueField === "name"
                                    ? relationLabel(
                                        lookups,
                                        filter.relation!,
                                        option.id,
                                      )
                                    : option.id
                                }
                              >
                                {option.label}
                              </option>
                            ),
                          )
                        : (filter.options ?? []).map((option) => (
                            <option key={option} value={option}>
                              {t(
                                `${filter.labels ?? `values.${filter.key}`}.${option}`,
                              )}
                            </option>
                          ))}
                    </select>
                    {filter.kind === "period" &&
                      filters[filter.key] === "custom" && (
                        <>
                          <div className="sm:w-44">
                            <DatePicker
                              value={filters.date_from ?? ""}
                              onChange={(value) =>
                                updateFilters({ date_from: value })
                              }
                              placeholder={t("filters.dateFrom")}
                              ariaLabel={t("filters.dateFrom")}
                            />
                          </div>
                          <div className="sm:w-44">
                            <DatePicker
                              value={filters.date_to ?? ""}
                              onChange={(value) =>
                                updateFilters({ date_to: value })
                              }
                              placeholder={t("filters.dateTo")}
                              ariaLabel={t("filters.dateTo")}
                            />
                          </div>
                        </>
                      )}
                  </Fragment>
                ),
              )}
            </div>
            {config.softDeletes &&
              can(
                resource === "documents"
                  ? "documents.restore"
                  : config.permissions?.delete,
              ) && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowTrash((current) => !current);
                    setPage(1);
                    setActiveFolderId(null);
                  }}
                >
                  <TrashBinIcon />
                  {t(showTrash ? "showActive" : "trash")}
                </Button>
              )}
          </div>
        </div>

        {resource === "folders" ? (
          <div className="p-5">
            {!showTrash && (
              <div className="mb-5 flex flex-wrap items-center gap-2 text-sm">
                <button
                  type="button"
                  onClick={() => setActiveFolderId(null)}
                  className="font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
                >
                  {t("folderHome")}
                </button>
                {activeFolder &&
                  asText(activeFolder.path)
                    .split("/")
                    .filter(Boolean)
                    .map((id) =>
                      records.find((record) => String(record.id) === id),
                    )
                    .filter((folder): folder is ResourceRecord =>
                      Boolean(folder),
                    )
                    .map((folder) => (
                      <span key={folder.id} className="flex items-center gap-2">
                        <ChevronRightIcon className="size-4 text-gray-400 rtl:-scale-x-100" />
                        <button
                          type="button"
                          onClick={() => setActiveFolderId(folder.id)}
                          className="font-medium text-gray-700 hover:text-brand-600 dark:text-gray-200"
                        >
                          {asText(folder.name)}
                        </button>
                      </span>
                    ))}
              </div>
            )}
            {activeFolder && !showTrash && (
              <div className="mb-6 flex items-center gap-3 rounded-xl bg-brand-50/70 p-4 dark:bg-brand-500/10">
                <FolderIcon className="size-8 text-brand-500" />
                <div className="min-w-0 flex-1">
                  <h4 className="font-semibold text-gray-800 dark:text-white/90">
                    {asText(activeFolder.name)}
                  </h4>
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                    {asText(activeFolder.description) || t("folderDescription")}
                  </p>
                </div>
                {activeFolder.parent_id != null && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setActiveFolderId(activeFolder.parent_id as number)
                    }
                  >
                    {t("folderBack")}
                  </Button>
                )}
              </div>
            )}
            {loading ? (
              <EmptyState>{t("loading")}</EmptyState>
            ) : folderChildren.length ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {folderChildren.map((folder) => {
                  const childCount = records.filter(
                    (item) =>
                      !item.deleted_at &&
                      asText(item.parent_id) === asText(folder.id),
                  ).length;
                  const documentCount = lookups.documents.filter(
                    (item) => asText(item.folder_id) === asText(folder.id),
                  ).length;
                  return (
                    <article
                      key={folder.id}
                      className="group rounded-xl border border-gray-200 bg-white p-4 transition hover:border-brand-300 hover:shadow-theme-sm dark:border-gray-800 dark:bg-gray-900/40 dark:hover:border-brand-500/50"
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          disabled={showTrash}
                          onClick={() => setActiveFolderId(folder.id)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-start"
                        >
                          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-500 dark:bg-amber-500/10">
                            <FolderIcon className="size-7" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-gray-800 dark:text-white/90">
                              {asText(folder.name)}
                            </span>
                            <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">
                              {showTrash
                                ? `${t("deletedAt")} ${formatDateTime(folder.deleted_at as string)}`
                                : `${childCount} ${t("subfolders")} · ${documentCount} ${t("documentsCount")}`}
                            </span>
                          </span>
                        </button>
                        <div className="flex gap-1 opacity-70 transition group-hover:opacity-100">
                          {showTrash ? (
                            can("folders.delete") && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => restoreRecord(folder)}
                              >
                                <ArchiveIcon />
                                {t("restore")}
                              </Button>
                            )
                          ) : (
                            <>
                              {canShareFolder(folder) && (
                                <Button
                                  size="icon-sm"
                                  variant="outline"
                                  aria-label={t("share")}
                                  title={t("share")}
                                  onClick={() => setShareFolder(folder)}
                                >
                                  <ShareIcon />
                                </Button>
                              )}
                              {canEditRecord(folder) && (
                                <Button
                                  size="icon-sm"
                                  variant="outline"
                                  aria-label={t("edit")}
                                  title={t("edit")}
                                  onClick={() => openEdit(folder)}
                                >
                                  <PencilIcon />
                                </Button>
                              )}
                              {canDeleteRecord(folder) && (
                                <Button
                                  size="icon-sm"
                                  variant="outline"
                                  aria-label={t("delete")}
                                  title={t("delete")}
                                  onClick={() => deleteRecord(folder)}
                                >
                                  <TrashBinIcon className="text-red-500" />
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                      {folder.description ? (
                        <p className="mt-3 line-clamp-2 text-sm text-gray-500 dark:text-gray-400">
                          {asText(folder.description)}
                        </p>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-gray-300 px-5 py-10 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
                {t("empty")}
              </div>
            )}
            {folderDocuments.length > 0 && (
              <div className="mt-8">
                <h4 className="mb-3 text-sm font-semibold text-gray-700 dark:text-gray-200">
                  {t("folderDocuments")}
                </h4>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {folderDocuments.map((document) => (
                    <button
                      type="button"
                      key={document.id}
                      onClick={() => void navigate(`/documents/${document.id}`)}
                      className="flex items-center gap-3 rounded-xl border border-gray-200 p-4 text-start transition hover:border-brand-300 dark:border-gray-800"
                    >
                      <span className="flex size-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
                        <FileIcon className="size-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-gray-800 dark:text-white/90">
                          {document.title}
                        </span>
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {document.reference}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-100 dark:divide-gray-800">
                <thead className="bg-gray-50 dark:bg-gray-900/40">
                  <tr>
                    {config.columns.map((column) => (
                      <th
                        key={column}
                        className="px-5 py-3 text-start text-xs font-medium text-gray-500 uppercase dark:text-gray-400"
                      >
                        {t(`fields.${column}`)}
                      </th>
                    ))}
                    {hasActionsColumn && (
                      <th className="px-5 py-3 text-start text-xs font-medium text-gray-500 uppercase dark:text-gray-400">
                        {t("actions")}
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {!loading &&
                    filteredRecords.map((record) => (
                      <tr
                        key={record.id}
                        className={
                          resource === "notifications" && !record.read_at
                            ? "bg-brand-50/40 dark:bg-brand-500/5"
                            : undefined
                        }
                      >
                        {config.columns.map((column) => (
                          <td
                            key={column}
                            className="max-w-72 px-5 py-4 text-sm text-gray-700 dark:text-gray-300"
                          >
                            {resource === "documents" &&
                            column === "title" &&
                            !record.deleted_at ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void navigate(`/documents/${record.id}`)
                                }
                                className="line-clamp-2 text-start font-medium text-gray-800 hover:text-brand-600 dark:text-white/90"
                              >
                                {renderCell(record, column)}
                              </button>
                            ) : (
                              <span className="line-clamp-2">
                                {renderCell(record, column)}
                              </span>
                            )}
                          </td>
                        ))}
                        {hasActionsColumn && (
                          <td className="px-5 py-4 whitespace-nowrap">
                            {renderActions(record)}
                          </td>
                        )}
                      </tr>
                    ))}
                  {(loading || filteredRecords.length === 0) && (
                    <tr>
                      <td
                        colSpan={
                          config.columns.length + (hasActionsColumn ? 1 : 0)
                        }
                        className="px-5 py-12 text-center text-sm text-gray-500 dark:text-gray-400"
                      >
                        {loading ? t("loading") : t("empty")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={page}
              lastPage={lastPage}
              total={total}
              onPageChange={setPage}
            />
          </>
        )}
      </section>

      <ResourceFormDialog
        definition={config}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editing={editing}
        initialValues={initialValues}
        onSubmit={saveRecord}
        validate={
          // Contrôle « document ou dossier, utilisateur ou service » : à la création
          // seulement (en modification ces champs sont masqués et vides).
          resource === "shares" && !editing
            ? (values) => {
                if (Boolean(values.document_id) === Boolean(values.folder_id))
                  return {
                    field: "document_id",
                    message: t("shareTargetError"),
                  };
                if (Boolean(values.user_id) === Boolean(values.department_id))
                  return {
                    field: "user_id",
                    message: t("shareRecipientError"),
                  };
                return null;
              }
            : undefined
        }
        footerNote={
          resource === "shares" && !editing ? (
            <p className="rounded-lg bg-blue-50 p-3 text-xs text-blue-800 dark:bg-blue-500/10 dark:text-blue-300">
              {t("shareRuleHint")}
            </p>
          ) : undefined
        }
      />

      {shareFolder && (
        <ShareDialog
          open
          onOpenChange={(open) => !open && setShareFolder(null)}
          target={{
            type: "folder",
            id: Number(shareFolder.id),
            label: asText(shareFolder.name),
          }}
          onShared={() => setNotice(t("sharedNotice"))}
        />
      )}
    </div>
  );
}
