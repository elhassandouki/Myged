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
import { api } from "@/services/api-client";
import {
  ArchiveIcon,
  ChevronRightIcon,
  FileIcon,
  FolderIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TrashBinIcon,
} from "@/icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { type Resolver, useForm } from "react-hook-form";
import { z } from "zod";
import { initialDepartments, initialUsers } from "./organization/types";
import {
  getResourceDefinition,
  type FieldDefinition,
  type ResourceKey,
  type ResourceRecord,
  type ResourceValue,
} from "./resource-data";

const userStorageKey = "myged.users";
const departmentStorageKey = "myged.departments";
const valuesStoragePrefix = "myged.resource.";
type FormValues = Record<string, string>;
const apiResources = new Set<ResourceKey>([
  "categories",
  "folders",
  "tags",
  "documents",
]);
const createRecordId = () => Date.now();
const currentTimestamp = () => new Date().toISOString();

function loadRecords(resource: ResourceKey): ResourceRecord[] {
  try {
    const stored = localStorage.getItem(`${valuesStoragePrefix}${resource}`);
    if (stored) return JSON.parse(stored) as ResourceRecord[];
    if (resource === "folders") {
      return getResourceDefinition(resource).initialRecords.map((record) => ({
        ...record,
        user_id: record.user_id ?? 1,
      }));
    }
    return getResourceDefinition(resource).initialRecords;
  } catch {
    return getResourceDefinition(resource).initialRecords;
  }
}

function loadRelatedRecords(
  relation: FieldDefinition["relation"],
): ResourceRecord[] {
  if (relation === "users") {
    try {
      const saved = localStorage.getItem(userStorageKey);
      return (saved ? JSON.parse(saved) : initialUsers) as ResourceRecord[];
    } catch {
      return initialUsers as unknown as ResourceRecord[];
    }
  }
  if (relation === "departments") {
    try {
      const saved = localStorage.getItem(departmentStorageKey);
      return (saved
        ? JSON.parse(saved)
        : initialDepartments) as unknown as ResourceRecord[];
    } catch {
      return initialDepartments as unknown as ResourceRecord[];
    }
  }
  if (!relation) return [];
  return loadRecords(relation);
}

function toFormValues(
  record: ResourceRecord,
  fields: FieldDefinition[],
): FormValues {
  return Object.fromEntries(
    fields.map((field) => {
      const value = record[field.key];
      if (field.kind === "boolean")
        return [field.key, value ? "true" : "false"];
      if (field.kind === "tags") {
        return [field.key, Array.isArray(value) ? value.join(",") : ""];
      }
      if (field.kind === "datetime-local" && typeof value === "string") {
        return [field.key, value.slice(0, 16)];
      }
      return [field.key, value == null ? "" : String(value)];
    }),
  );
}

function toRecordValues(
  values: FormValues,
  fields: FieldDefinition[],
): Record<string, ResourceValue> {
  return Object.fromEntries(
    fields.map((field) => {
      const value = values[field.key] ?? "";
      if (field.kind === "boolean") return [field.key, value === "true"];
      if (field.kind === "number")
        return [field.key, value ? Number(value) : null];
      if (field.kind === "relation")
        return [field.key, value ? Number(value) : null];
      if (field.kind === "tags") {
        return [field.key, value.split(",").filter(Boolean)];
      }
      return [field.key, value || null];
    }),
  );
}

function recordLabel(record: ResourceRecord): string {
  return String(record.name ?? record.title ?? record.reference ?? record.id);
}

function recordDisplayValue(
  value: ResourceValue | undefined,
  fieldKey: string,
  fields: FieldDefinition[],
  t: ReturnType<typeof useTranslations>,
): string {
  if (value == null || value === "") return "—";
  const field = fields.find((item) => item.key === fieldKey);
  if (field?.relation) {
    const related = loadRelatedRecords(field.relation);
    if (field.kind === "tags" && Array.isArray(value)) {
      return value
        .map((id) => {
          const found = related.find((item) => String(item.id) === String(id));
          return found ? recordLabel(found) : String(id);
        })
        .join(", ");
    }
    const found = related.find((item) => String(item.id) === String(value));
    return found ? recordLabel(found) : String(value);
  }
  if (field?.kind === "select") return t(`values.${fieldKey}.${String(value)}`);
  if (field?.kind === "boolean") return t(value ? "yes" : "no");
  if (Array.isArray(value)) return value.join(", ");
  if (fieldKey === "has_password") return t(value ? "yes" : "no");
  return String(value);
}

function logActivity(
  action: string,
  subject: string,
  subjectId: number | string,
) {
  try {
    const key = `${valuesStoragePrefix}activityLogs`;
    const saved = localStorage.getItem(key);
    const logs = saved ? (JSON.parse(saved) as ResourceRecord[]) : [];
    logs.unshift({
      id: createRecordId(),
      user_id: 1,
      action,
      subject_type: subject,
      subject_id: subjectId,
      description: `${action} ${subject} #${subjectId}`,
      properties: null,
      ip_address: null,
      user_agent: "Frontend-only demo",
      created_at: currentTimestamp(),
    });
    localStorage.setItem(key, JSON.stringify(logs));
  } catch {
    // A local demo audit entry is best-effort and must not block CRUD actions.
  }
}

export default function ResourcePage({ resource }: { resource: ResourceKey }) {
  const t = useTranslations("ged");
  const config = getResourceDefinition(resource);
  const [records, setRecords] = useState<ResourceRecord[]>(() =>
    loadRecords(resource),
  );
  const [query, setQuery] = useState("");
  const [showTrash, setShowTrash] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ResourceRecord | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [activeFolderId, setActiveFolderId] = useState<number | string | null>(
    null,
  );
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (!apiResources.has(resource)) return;
    let active = true;
    api<{ data: ResourceRecord[] }>(
      `/${resource}${resource === "documents" && showTrash ? "?trashed=1" : ""}`,
    )
      .then((result) => {
        if (active)
          setRecords(result.data.map((record) => ({
            ...record,
            tag_ids: Array.isArray(record.tags)
              ? (record.tags as unknown as Array<{ id: number }>).map((tag) => tag.id)
              : record.tag_ids,
          })));
      })
      .catch((error: unknown) => {
        if (active)
          setLoadError(error instanceof Error ? error.message : String(error));
      });
    return () => {
      active = false;
    };
  }, [resource, showTrash]);
  const validationShape = Object.fromEntries(
    config.fields.map((field) => [
      field.key,
      field.kind === "number"
        ? (field.required
            ? z.string().regex(/^\d+$/, t("validationNumber"))
            : z.string().regex(/^\d*$/, t("validationNumber"))
          ).refine(
            (value) =>
              !value || field.min === undefined || Number(value) >= field.min,
            t("validationMin", { min: field.min ?? 0 }),
          )
        : field.required
          ? z.string().trim().min(1, t("required"))
          : z.string(),
    ]),
  );
  const validationSchema = z.object(validationShape);
  const emptyValues = Object.fromEntries(
    config.fields.map((field) => [
      field.key,
      field.defaultValue ?? (field.kind === "boolean" ? "false" : ""),
    ]),
  );
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(validationSchema) as Resolver<FormValues>,
    defaultValues: emptyValues,
  });

  useEffect(() => {
    if (apiResources.has(resource)) return;
    localStorage.setItem(
      `${valuesStoragePrefix}${resource}`,
      JSON.stringify(records),
    );
  }, [records, resource]);

  const visibleRecords = config.softDeletes
    ? records.filter((record) => Boolean(record.deleted_at) === showTrash)
    : records;
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filteredRecords = !normalizedQuery
    ? visibleRecords
    : visibleRecords.filter((record) =>
        Object.values(record)
          .map((value) => (Array.isArray(value) ? value.join(" ") : value))
          .join(" ")
          .toLocaleLowerCase()
          .includes(normalizedQuery),
      );

  const activeFolder =
    resource === "folders"
      ? records.find((record) => String(record.id) === String(activeFolderId))
      : undefined;
  const folderChildren =
    resource === "folders"
      ? filteredRecords.filter(
          (record) =>
            String(record.parent_id ?? "") === String(activeFolderId ?? ""),
        )
      : [];
  const folderDocuments =
    resource === "folders"
      ? loadRecords("documents").filter(
          (record) =>
            String(record.folder_id ?? "") === String(activeFolderId ?? ""),
        )
      : [];

  const openCreate = () => {
    setEditing(null);
    setSelectedFile(null);
    setSelectedTags([]);
    reset(emptyValues);
    if (resource === "folders" && activeFolderId !== null)
      setValue("parent_id", String(activeFolderId));
    setDialogOpen(true);
  };

  const openEdit = (record: ResourceRecord) => {
    setEditing(record);
    setSelectedFile(null);
    setSelectedTags(
      Array.isArray(record.tag_ids) ? record.tag_ids.map(String) : [],
    );
    reset(toFormValues(record, config.fields));
    setDialogOpen(true);
  };

  const saveRecord = async (values: FormValues) => {
    if (resource === "documentVersions" && !selectedFile && !editing) {
      setError("original_name", { message: t("required") });
      return;
    }
    if (resource === "documents" && !selectedFile && !editing) {
      setError("file", { message: t("required") });
      return;
    }
    if (resource === "shares") {
      const hasOneTarget =
        Boolean(values.document_id) !== Boolean(values.folder_id);
      const hasOneRecipient =
        Boolean(values.user_id) !== Boolean(values.department_id);
      if (!hasOneTarget) {
        setError("document_id", { message: t("shareTargetError") });
        return;
      }
      if (!hasOneRecipient) {
        setError("user_id", { message: t("shareRecipientError") });
        return;
      }
    }

    const duplicate = config.fields.find(
      (field) =>
        field.unique &&
        records.some(
          (record) =>
            String(record[field.key] ?? "").toLocaleLowerCase() ===
              values[field.key]?.trim().toLocaleLowerCase() &&
            record.id !== editing?.id,
        ),
    );
    if (duplicate) {
      setError(duplicate.key, { message: t("duplicate") });
      return;
    }
    if (
      resource === "documentVersions" &&
      records.some(
        (record) =>
          record.document_id === Number(values.document_id) &&
          record.version_number === Number(values.version_number) &&
          record.id !== editing?.id,
      )
    ) {
      setError("version_number", { message: t("versionDuplicate") });
      return;
    }

    const valuesAsRecord = toRecordValues(values, config.fields);
    if (apiResources.has(resource)) {
      try {
        let body: BodyInit;
        let headers: HeadersInit | undefined;
        if (resource === "documents" && !editing) {
          const form = new FormData();
          form.append("file", selectedFile!);
          for (const [key, value] of Object.entries(valuesAsRecord)) {
            if (key === "file" || value == null) continue;
            if (key === "tag_ids") {
              for (const tagId of value as string[]) form.append("tags[]", tagId);
            } else {
              form.append(key, String(value));
            }
          }
          body = form;
        } else {
          const payload = resource === "documents"
            ? { ...valuesAsRecord, tags: valuesAsRecord.tag_ids }
            : valuesAsRecord;
          delete (payload as Record<string, unknown>).tag_ids;
          body = JSON.stringify(payload);
          headers = { "Content-Type": "application/json" };
        }
        const saved = await api<ResourceRecord>(
          `/${resource}${editing ? `/${editing.id}` : ""}`,
          {
            method: editing ? "PUT" : "POST",
            body,
            headers,
            csrf: true,
          },
        );
        if (resource === "documents" && selectedFile && editing) {
          const upload = new FormData();
          upload.append("file", selectedFile);
          await api(`/documents/${editing.id}/versions`, {
            method: "POST",
            body: upload,
            csrf: true,
          });
        }
        setRecords((current) =>
          editing
            ? current.map((record) => (record.id === saved.id ? {
                ...saved,
                tag_ids: Array.isArray(saved.tags)
                  ? (saved.tags as unknown as Array<{ id: number }>).map((tag) => tag.id)
                  : valuesAsRecord.tag_ids,
              } : record))
            : [{
                ...saved,
                tag_ids: Array.isArray(saved.tags)
                  ? (saved.tags as unknown as Array<{ id: number }>).map((tag) => tag.id)
                  : valuesAsRecord.tag_ids,
              }, ...current],
        );
        setDialogOpen(false);
        setLoadError("");
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : String(error));
      }
      return;
    }
    if (resource === "documentVersions" && selectedFile) {
      const checksumBuffer = await crypto.subtle.digest(
        "SHA-256",
        await selectedFile.arrayBuffer(),
      );
      const checksum = Array.from(new Uint8Array(checksumBuffer))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
      const extension =
        selectedFile.name.split(".").pop()?.toLocaleLowerCase() ?? "";
      Object.assign(valuesAsRecord, {
        original_name: selectedFile.name,
        file_path: `frontend-demo/${selectedFile.name}`,
        mime_type: selectedFile.type || "application/octet-stream",
        extension,
        size: selectedFile.size,
        checksum,
      });
    }
    let nextRecord: ResourceRecord;
    if (editing) {
      if (resource === "shareLinks") {
        valuesAsRecord.has_password =
          Boolean(values.password) || Boolean(editing.has_password);
        delete valuesAsRecord.password;
      }
      if (resource === "folders") {
        const oldPath = String(editing.path ?? `/${editing.id}/`);
        const parent = records.find(
          (record) => String(record.id) === values.parent_id,
        );
        const nextPath = `${String(parent?.path ?? "/")}${editing.id}/`;
        valuesAsRecord.path = nextPath;
        setRecords((current) =>
          current.map((record) => {
            if (record.id === editing.id) {
              return {
                ...editing,
                ...valuesAsRecord,
                updated_at: currentTimestamp(),
              };
            }
            if (String(record.path ?? "").startsWith(oldPath)) {
              return {
                ...record,
                path: `${nextPath}${String(record.path).slice(oldPath.length)}`,
              };
            }
            return record;
          }),
        );
        logActivity("updated", resource, editing.id);
        setDialogOpen(false);
        return;
      }
      nextRecord = {
        ...editing,
        ...valuesAsRecord,
        updated_at: currentTimestamp(),
      };
      setRecords((current) =>
        current.map((record) =>
          record.id === editing.id ? nextRecord : record,
        ),
      );
      logActivity("updated", resource, editing.id);
    } else {
      const id =
        resource === "notifications" ? crypto.randomUUID() : createRecordId();
      if (resource === "folders") {
        const parent = records.find(
          (record) => String(record.id) === values.parent_id,
        );
        valuesAsRecord.path = `${String(parent?.path ?? "/")}${id}/`;
      }
      nextRecord = {
        id,
        ...valuesAsRecord,
        created_at: currentTimestamp(),
        updated_at: currentTimestamp(),
      };
      if (resource === "shareLinks") {
        const safeValues = { ...nextRecord };
        delete safeValues.password;
        nextRecord = {
          ...safeValues,
          has_password: Boolean(values.password),
          token: crypto.randomUUID().replaceAll("-", ""),
          download_count: valuesAsRecord.download_count ?? 0,
          is_active: valuesAsRecord.is_active ?? true,
        };
      }
      if (
        resource === "favorites" &&
        records.some(
          (record) =>
            record.user_id === valuesAsRecord.user_id &&
            record.document_id === valuesAsRecord.document_id,
        )
      ) {
        setError("document_id", { message: t("favoriteDuplicate") });
        return;
      }
      setRecords((current) => [nextRecord, ...current]);
      logActivity("created", resource, id);
    }
    setDialogOpen(false);
  };

  const deleteRecord = async (record: ResourceRecord) => {
    if (!window.confirm(t("confirmDelete", { name: recordLabel(record) })))
      return;
    if (apiResources.has(resource)) {
      try {
        await api<void>(`/${resource}/${record.id}`, {
          method: "DELETE",
          csrf: true,
        });
        setRecords((current) => current.filter((item) => item.id !== record.id));
        setLoadError("");
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : String(error));
      }
      return;
    }
    if (config.softDeletes) {
      setRecords((current) =>
        current.map((item) =>
          item.id === record.id
            ? { ...item, deleted_at: currentTimestamp() }
            : item,
        ),
      );
    } else {
      setRecords((current) =>
        current
          .filter((item) => item.id !== record.id)
          .map((item) =>
            resource === "categories" && item.parent_id === record.id
              ? { ...item, parent_id: null }
              : item,
          ),
      );
      if (resource === "categories") {
        for (const table of ["categories", "documents"] as const) {
          const tableKey = `${valuesStoragePrefix}${table}`;
          const related = loadRecords(table);
          localStorage.setItem(
            tableKey,
            JSON.stringify(
              related
                .map((item) => {
                  const relationKey =
                    table === "categories" ? "parent_id" : "category_id";
                  return item[relationKey] === record.id
                    ? { ...item, [relationKey]: null }
                    : item;
                })
                .filter(
                  (item) => !(table === "categories" && item.id === record.id),
                ),
            ),
          );
        }
      }
      if (resource === "tags") {
        const documents = loadRecords("documents");
        localStorage.setItem(
          `${valuesStoragePrefix}documents`,
          JSON.stringify(
            documents.map((document) => ({
              ...document,
              tag_ids: Array.isArray(document.tag_ids)
                ? document.tag_ids.filter(
                    (id) => String(id) !== String(record.id),
                  )
                : [],
            })),
          ),
        );
      }
    }
    logActivity("deleted", resource, record.id);
  };

  const restoreRecord = async (record: ResourceRecord) => {
    if (apiResources.has(resource)) {
      try {
        const restored = await api<ResourceRecord>(`/${resource}/${record.id}/restore`, {
          method: "POST",
          csrf: true,
        });
        setRecords((current) => current.map((item) => item.id === record.id ? restored : item));
        setLoadError("");
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : String(error));
      }
      return;
    }
    setRecords((current) =>
      current.map((item) =>
        item.id === record.id ? { ...item, deleted_at: null } : item,
      ),
    );
    logActivity("restored", resource, record.id);
  };

  const getOptions = (field: FieldDefinition) => {
    if (field.relation) {
      const related = loadRelatedRecords(field.relation);
      if (field.relation === resource && editing) {
        const folderPath = String(editing.path ?? `/${editing.id}/`);
        return related.filter((record) => {
          if (record.id === editing.id) return false;
          if (resource === "folders") {
            return !String(record.path ?? "").startsWith(folderPath);
          }
          return true;
        });
      }
      return related;
    }
    return (field.options ?? []).map((value, id) => ({
      id: id + 1,
      name: value,
    }));
  };

  return (
    <div>
      <PageMeta
        title={t(`resources.${resource}.title`)}
        description={t(`resources.${resource}.description`)}
      />
      <PageBreadcrumb pageTitle={t(`resources.${resource}.title`)} />
      {loadError && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          {loadError}
        </p>
      )}

      <section className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800">
          <div>
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              {t(`resources.${resource}.title`)}
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {t(`resources.${resource}.description`)}
            </p>
          </div>
          {config.canCreate !== false && !config.readOnly && (
            <Button onClick={openCreate}>
              <PlusIcon />
              {t("add")}
            </Button>
          )}
        </div>

        <div className="border-b border-gray-100 p-5 dark:border-gray-800">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <SearchIcon className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("search")}
                className="ps-9"
              />
            </div>
            {config.softDeletes && (
              <Button
                variant="outline"
                onClick={() => setShowTrash((current) => !current)}
              >
                {t(showTrash ? "showActive" : "trash")}
              </Button>
            )}
          </div>
        </div>

        {resource === "folders" ? (
          <div className="p-5">
            <div className="mb-5 flex flex-wrap items-center gap-2 text-sm">
              <button
                type="button"
                onClick={() => setActiveFolderId(null)}
                className="font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
              >
                {t("folderHome")}
              </button>
              {activeFolder && (
                <>
                  <ChevronRightIcon className="size-4 text-gray-400" />
                  <span className="font-medium text-gray-700 dark:text-gray-200">
                    {recordLabel(activeFolder)}
                  </span>
                </>
              )}
            </div>
            {activeFolder && (
              <div className="mb-6 flex items-center gap-3 rounded-xl bg-brand-50/70 p-4 dark:bg-brand-500/10">
                <FolderIcon className="size-8 text-brand-500" />
                <div className="min-w-0 flex-1">
                  <h4 className="font-semibold text-gray-800 dark:text-white/90">
                    {recordLabel(activeFolder)}
                  </h4>
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                    {String(activeFolder.description || t("folderDescription"))}
                  </p>
                </div>
                {activeFolder.parent_id != null && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setActiveFolderId(
                        activeFolder.parent_id as number | string,
                      )
                    }
                  >
                    {t("folderBack")}
                  </Button>
                )}
              </div>
            )}
            {folderChildren.length ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {folderChildren.map((folder) => {
                  const childCount = records.filter(
                    (item) =>
                      String(item.parent_id ?? "") === String(folder.id),
                  ).length;
                  const documentCount = loadRecords("documents").filter(
                    (item) =>
                      String(item.folder_id ?? "") === String(folder.id),
                  ).length;
                  return (
                    <article
                      key={folder.id}
                      className="group rounded-xl border border-gray-200 bg-white p-4 transition hover:border-brand-300 hover:shadow-theme-sm dark:border-gray-800 dark:bg-gray-900/40 dark:hover:border-brand-500/50"
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveFolderId(folder.id)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-start"
                        >
                          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-500 dark:bg-amber-500/10">
                            <FolderIcon className="size-7" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-gray-800 dark:text-white/90">
                              {recordLabel(folder)}
                            </span>
                            <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">
                              {childCount} {t("subfolders")} · {documentCount}{" "}
                              {t("documentsCount")}
                            </span>
                          </span>
                        </button>
                        <div className="flex gap-1 opacity-70 transition group-hover:opacity-100">
                          <Button
                            size="icon-sm"
                            variant="outline"
                            aria-label={t("edit")}
                            onClick={() => openEdit(folder)}
                          >
                            <PencilIcon />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="outline"
                            aria-label={t("delete")}
                            onClick={() => deleteRecord(folder)}
                          >
                            <TrashBinIcon className="text-red-500" />
                          </Button>
                        </div>
                      </div>
                      {folder.description && (
                        <p className="mt-3 line-clamp-2 text-sm text-gray-500 dark:text-gray-400">
                          {String(folder.description)}
                        </p>
                      )}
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
                    <div
                      key={document.id}
                      className="flex items-center gap-3 rounded-xl border border-gray-200 p-4 dark:border-gray-800"
                    >
                      <span className="flex size-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
                        <FileIcon className="size-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                          {recordLabel(document)}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {String(document.reference ?? "")}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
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
                  {!config.readOnly &&
                    (config.canEdit !== false ||
                      config.canDelete !== false ||
                      config.softDeletes) && (
                      <th className="px-5 py-3 text-start text-xs font-medium text-gray-500 uppercase dark:text-gray-400">
                        {t("actions")}
                      </th>
                    )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {filteredRecords.map((record) => (
                  <tr key={record.id}>
                    {config.columns.map((column) => (
                      <td
                        key={column}
                        className="max-w-72 px-5 py-4 text-sm text-gray-700 dark:text-gray-300"
                      >
                        <span className="line-clamp-2">
                          {recordDisplayValue(
                            record[column],
                            column,
                            config.fields,
                            t,
                          )}
                        </span>
                      </td>
                    ))}
                    {!config.readOnly &&
                      (config.canEdit !== false ||
                        config.canDelete !== false ||
                        config.softDeletes) && (
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            {config.softDeletes && record.deleted_at ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => restoreRecord(record)}
                              >
                                <ArchiveIcon />
                                {t("restore")}
                              </Button>
                            ) : (
                              config.canEdit !== false && (
                                <Button
                                  size="icon-sm"
                                  variant="outline"
                                  aria-label={t("edit")}
                                  onClick={() => openEdit(record)}
                                >
                                  <PencilIcon />
                                </Button>
                              )
                            )}
                            {(!config.softDeletes || !record.deleted_at) &&
                              config.canDelete !== false && (
                                <Button
                                  size="icon-sm"
                                  variant="outline"
                                  aria-label={t("delete")}
                                  onClick={() => deleteRecord(record)}
                                >
                                  <TrashBinIcon className="text-red-500" />
                                </Button>
                              )}
                          </div>
                        </td>
                      )}
                  </tr>
                ))}
                {filteredRecords.length === 0 && (
                  <tr>
                    <td
                      colSpan={
                        config.columns.length + (config.readOnly ? 0 : 1)
                      }
                      className="px-5 py-12 text-center text-sm text-gray-500 dark:text-gray-400"
                    >
                      {t("empty")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader className="pe-10">
            <DialogTitle>
              {editing
                ? t("editResource", {
                    resource: t(`resources.${resource}.singular`),
                  })
                : t("createResource", {
                    resource: t(`resources.${resource}.singular`),
                  })}
            </DialogTitle>
            <DialogDescription>
              {t(`resources.${resource}.description`)}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={handleSubmit(saveRecord)}
            className="space-y-4"
            noValidate
          >
            {config.fields.map((field) => {
              const options = getOptions(field);
              const error = errors[field.key];
              return (
                <Field key={field.key} data-invalid={Boolean(error)}>
                  <FieldLabel>{t(`fields.${field.key}`)}</FieldLabel>
                  {field.kind === "textarea" ? (
                    <textarea
                      {...register(field.key)}
                      rows={3}
                      aria-invalid={Boolean(error)}
                      className="w-full rounded-[10px] border border-gray-300 bg-white px-4 py-3 text-sm text-gray-800 outline-none focus:border-brand-300 focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                    />
                  ) : field.kind === "relation" ||
                    field.kind === "select" ||
                    field.kind === "boolean" ? (
                    <select
                      {...register(field.key)}
                      aria-invalid={Boolean(error)}
                      className="h-11 w-full rounded-[10px] border border-gray-300 bg-white px-4 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                    >
                      {!field.required && <option value="">{t("none")}</option>}
                      {field.kind === "boolean" ? (
                        <>
                          <option value="true">{t("yes")}</option>
                          <option value="false">{t("no")}</option>
                        </>
                      ) : (
                        options.map((option) => (
                          <option
                            key={option.id}
                            value={
                              field.kind === "select"
                                ? String(option.name ?? "")
                                : option.id
                            }
                          >
                            {field.kind === "select"
                              ? t(
                                  `values.${field.key}.${String(option.name ?? "")}`,
                                )
                              : recordLabel(option)}
                          </option>
                        ))
                      )}
                    </select>
                  ) : field.kind === "tags" ? (
                    <div className="flex flex-wrap gap-2 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                      {options.map((option) => {
                        const value = String(option.id);
                        const checked = selectedTags.includes(value);
                        return (
                          <label
                            key={option.id}
                            className="flex cursor-pointer items-center gap-2 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const next = checked
                                  ? selectedTags.filter(
                                      (item) => item !== value,
                                    )
                                  : [...selectedTags, value];
                                setSelectedTags(next);
                                setValue(field.key, next.join(","), {
                                  shouldDirty: true,
                                });
                              }}
                              className="size-4 accent-brand-500"
                            />
                            {recordLabel(option)}
                          </label>
                        );
                      })}
                      {options.length === 0 && (
                        <span className="text-sm text-gray-500">
                          {t("noRelatedRecords")}
                        </span>
                      )}
                    </div>
                  ) : field.kind === "file" ? (
                    <Input
                      type="file"
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        setSelectedFile(file);
                        setValue(field.key, file?.name ?? "", {
                          shouldValidate: true,
                        });
                      }}
                    />
                  ) : field.kind === "number" ? (
                    <Input
                      type="number"
                      min={field.min ?? 0}
                      {...register(field.key)}
                      aria-invalid={Boolean(error)}
                    />
                  ) : (
                    <Input
                      type={field.kind}
                      {...register(field.key)}
                      aria-invalid={Boolean(error)}
                    />
                  )}
                  <FieldError errors={[error]} />
                </Field>
              );
            })}
            {resource === "shares" && (
              <p className="rounded-lg bg-blue-50 p-3 text-xs text-blue-800 dark:bg-blue-500/10 dark:text-blue-300">
                {t("shareRuleHint")}
              </p>
            )}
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
