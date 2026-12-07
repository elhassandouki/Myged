/**
 * Adaptateurs HTTP des ressources affichées par ResourcePage.
 * Chaque ressource réutilise les endpoints Laravel existants (routes/api.php).
 */
import { asText, fromDateTimeLocal } from "@/features/ged/utils/format";
import {
  api,
  toFormData,
  type Paginated,
  type QueryParams,
} from "@/services/api-client";
import type { ResourceKey, ResourceRecord } from "./resource-data";

export interface ListParams {
  page: number;
  q: string;
  trashed: boolean;
  filters: Record<string, string>;
}

export interface ListResult {
  records: ResourceRecord[];
  page: number;
  lastPage: number;
  total: number;
}

/** Valeurs du formulaire déjà typées (nombre, null, booléen, tableau…). */
export type FormRecordValues = Record<string, unknown>;

export interface ResourceApi {
  list: (params: ListParams) => Promise<ListResult>;
  create?: (values: FormRecordValues, file: File | null) => Promise<unknown>;
  update?: (
    record: ResourceRecord,
    values: FormRecordValues,
    file: File | null,
  ) => Promise<unknown>;
  remove?: (record: ResourceRecord) => Promise<void>;
  restore?: (record: ResourceRecord) => Promise<unknown>;
  forceDelete?: (record: ResourceRecord) => Promise<void>;
}

const json = (body: unknown) => JSON.stringify(body);

async function paginated(
  path: string,
  params: ListParams,
  query: QueryParams = {},
  normalize: (record: ResourceRecord) => ResourceRecord = (r) => r,
): Promise<ListResult> {
  const result = await api<Paginated<ResourceRecord>>(path, {
    query: { page: params.page, ...query },
  });
  return {
    records: result.data.map(normalize),
    page: result.current_page,
    lastPage: result.last_page,
    total: result.total,
  };
}

/** Référentiels paginés par 100 côté serveur : on charge toutes les pages. */
async function allPages(path: string): Promise<ListResult> {
  const records: ResourceRecord[] = [];
  for (let page = 1; ; page += 1) {
    const result = await api<Paginated<ResourceRecord>>(path, {
      query: { page },
    });
    records.push(...result.data);
    if (page >= result.last_page) break;
  }
  return { records, page: 1, lastPage: 1, total: records.length };
}

function catalog(path: string): ResourceApi {
  return {
    list: () => allPages(path),
    create: (values) => api(path, { method: "POST", body: json(values) }),
    update: (record, values) =>
      api(`${path}/${record.id}`, { method: "PUT", body: json(values) }),
    remove: (record) => api<void>(`${path}/${record.id}`, { method: "DELETE" }),
  };
}

const normalizeDocument = (record: ResourceRecord): ResourceRecord => ({
  ...record,
  tag_ids: Array.isArray(record.tags)
    ? (record.tags as Array<{ id: number }>).map((tag) => tag.id)
    : (record.tag_ids ?? []),
});

const documentPayload = (values: FormRecordValues) => {
  const payload: FormRecordValues = { ...values, tags: values.tag_ids ?? [] };
  delete payload.tag_ids;
  delete payload.file;
  return payload;
};

const adapters: Record<ResourceKey, ResourceApi> = {
  categories: catalog("/categories"),
  tags: catalog("/tags"),
  folders: {
    ...catalog("/folders"),
    restore: (record) =>
      api(`/folders/${record.id}/restore`, { method: "POST" }),
  },

  documents: {
    list: (params) =>
      paginated(
        "/documents",
        params,
        {
          q: params.q,
          trashed: params.trashed || undefined,
          per_page: 20,
          ...params.filters,
        },
        normalizeDocument,
      ),
    create: (values, file) => {
      const payload = documentPayload(values);
      return api("/documents", {
        method: "POST",
        body: toFormData({ ...payload, file }),
      });
    },
    update: async (record, values, file) => {
      const payload = documentPayload(values);
      // Un document archivé ou actif ne repasse pas en brouillon : on n'envoie le statut
      // que pour publier un brouillon (draft -> active).
      if (record.status !== "draft") delete payload.status;
      await api(`/documents/${record.id}`, {
        method: "PUT",
        body: json(payload),
      });
      if (file) {
        await api(`/documents/${record.id}/versions`, {
          method: "POST",
          body: toFormData({ file }),
        });
      }
    },
    remove: (record) =>
      api<void>(`/documents/${record.id}`, { method: "DELETE" }),
    restore: (record) =>
      api(`/documents/${record.id}/restore`, { method: "POST" }),
    forceDelete: (record) =>
      api<void>(`/documents/${record.id}/force`, { method: "DELETE" }),
  },

  documentVersions: {
    list: (params) =>
      paginated("/document-versions", params, { ...params.filters }),
    create: (values, file) =>
      api(`/documents/${asText(values.document_id)}/versions`, {
        method: "POST",
        body: toFormData({ file, change_note: values.change_note }),
      }),
  },

  shares: {
    list: (params) => paginated("/shares", params, { ...params.filters }),
    create: (values) => {
      const body = json({
        user_id: values.user_id,
        department_id: values.department_id,
        access_level: values.access_level,
        expires_at: fromDateTimeLocal(asText(values.expires_at)),
      });
      return values.document_id
        ? api(`/documents/${asText(values.document_id)}/shares`, {
            method: "POST",
            body,
          })
        : api(`/folders/${asText(values.folder_id)}/shares`, {
            method: "POST",
            body,
          });
    },
    update: (record, values) =>
      api(`/shares/${record.id}`, {
        method: "PUT",
        body: json({
          access_level: values.access_level,
          expires_at: fromDateTimeLocal(asText(values.expires_at)),
        }),
      }),
    remove: (record) => api<void>(`/shares/${record.id}`, { method: "DELETE" }),
  },

  shareLinks: {
    list: (params) => paginated("/share-links", params, { ...params.filters }),
    create: (values) =>
      api(`/documents/${asText(values.document_id)}/links`, {
        method: "POST",
        body: json({
          access_level: values.access_level,
          password: values.password || null,
          expires_at: fromDateTimeLocal(asText(values.expires_at)),
          max_downloads: values.max_downloads,
        }),
      }),
    update: (record, values) =>
      api(`/share-links/${record.id}`, {
        method: "PUT",
        body: json({
          access_level: values.access_level,
          is_active: values.is_active,
          expires_at: fromDateTimeLocal(asText(values.expires_at)),
          max_downloads: values.max_downloads,
          ...(values.password ? { password: values.password } : {}),
        }),
      }),
    remove: (record) =>
      api<void>(`/share-links/${record.id}`, { method: "DELETE" }),
  },

  accessRequests: {
    list: (params) =>
      paginated("/access-requests", params, { ...params.filters }),
    create: (values) =>
      api("/access-requests", { method: "POST", body: json(values) }),
    remove: (record) =>
      api<void>(`/access-requests/${record.id}`, { method: "DELETE" }),
  },

  favorites: {
    list: (params) => paginated("/favorites", params),
    create: (values) =>
      api("/favorites", {
        method: "POST",
        body: json({ document_id: values.document_id }),
      }),
    remove: (record) =>
      api<void>(`/favorites/${asText(record.document_id)}`, {
        method: "DELETE",
      }),
  },

  comments: {
    list: (params) => paginated("/comments", params, { ...params.filters }),
    create: (values) =>
      api("/comments", { method: "POST", body: json(values) }),
    update: (record, values) =>
      api(`/comments/${record.id}`, {
        method: "PUT",
        body: json({ body: values.body }),
      }),
    remove: (record) =>
      api<void>(`/comments/${record.id}`, { method: "DELETE" }),
  },

  activityLogs: {
    list: (params) =>
      paginated("/activity-logs", params, { q: params.q, ...params.filters }),
  },

  notifications: {
    list: (params) =>
      paginated("/notifications", params, { ...params.filters }, (record) => {
        const data = (record.data ?? {}) as Record<string, unknown>;
        return {
          ...record,
          title: data.title ?? record.type,
          message: data.message ?? "",
        };
      }),
    remove: (record) =>
      api<void>(`/notifications/${record.id}`, { method: "DELETE" }),
  },
};

export function getResourceApi(key: ResourceKey): ResourceApi {
  return adapters[key];
}

/** Ressources présentes dans /api/lookups : à recharger après une modification. */
export const lookupBackedResources = new Set<ResourceKey>([
  "categories",
  "folders",
  "tags",
  "documents",
]);
