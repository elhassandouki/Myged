/**
 * Définitions déclaratives des ressources GED affichées par ResourcePage :
 * champs du formulaire, colonnes du tableau, permissions Spatie requises.
 * Les appels HTTP correspondants sont dans resource-api.ts.
 * (Les anciennes données fictives `initialRecords` / localStorage ont été
 * remplacées par les données réelles de l'API.)
 */
export type ResourceKey =
  | "documents"
  | "documentVersions"
  | "folders"
  | "categories"
  | "tags"
  | "shares"
  | "shareLinks"
  | "accessRequests"
  | "favorites"
  | "comments"
  | "activityLogs"
  | "notifications";

export type ResourceValue = unknown;
export type ResourceRecord = { id: number | string } & Record<string, unknown>;

export type FieldKind =
  | "text"
  | "password"
  | "textarea"
  | "number"
  | "select"
  | "relation"
  | "date"
  | "datetime-local"
  | "color"
  | "boolean"
  | "file"
  | "tags"
  /** Recherche d'un document par référence ou titre (demande d'accès) */
  | "documentSearch";

export type RelationKey =
  "documents" | "folders" | "categories" | "tags" | "users" | "departments";

export interface FieldDefinition {
  key: string;
  kind: FieldKind;
  required?: boolean;
  defaultValue?: string;
  min?: number;
  relation?: RelationKey;
  options?: string[];
  /** Affiché seulement à la création (ex. cible d'un partage). */
  createOnly?: boolean;
  /** Affiché seulement en modification (ex. activer / désactiver un lien). */
  editOnly?: boolean;
  /** Clé de traduction (ged.hints.*) affichée sous le champ. */
  hint?: string;
  /** Date : interdit les jours passés (dates d'expiration). */
  future?: boolean;
  /** documentSearch : « visible » = documents accessibles (défaut : demande d'accès). */
  source?: "visible" | "request";
}

export type ColumnFormat =
  | "date"
  | "datetime"
  | "bytes"
  | "badge"
  | "color"
  | "boolean"
  | "url"
  | "tags"
  | "text";

export interface ColumnDisplay {
  relation?: RelationKey;
  /** Objet imbriqué renvoyé par l'API à utiliser en priorité (ex. "owner", "requester"). */
  nested?: string;
  format?: ColumnFormat;
  /** Clé de traduction (ged.*) affichée quand la valeur est vide, ex. « Illimité ». */
  emptyLabel?: string;
}

export interface FilterDefinition {
  key: string;
  /**
   * select (défaut) : liste simple ; multi : cases à cocher (valeurs séparées par
   * des virgules, mode « toutes / au moins une » dans matchKey) ; period : liste de
   * périodes, « custom » affiche deux calendriers (date_from, date_to).
   */
  kind?: "select" | "multi" | "period";
  matchKey?: string;
  /** Clé de traduction (ged.*) du choix « tout », à la place de filters.all.<key>. */
  allLabel?: string;
  relation?: RelationKey;
  options?: string[];
  /** Préfixe de traduction des options (ged.values.<x>.<option> ou ged.filters.<x>.<option>) */
  labels?: string;
  /** Champ envoyé à l'API pour une relation (id par défaut, "name" pour les tags). */
  valueField?: "id" | "name";
  permission?: string;
}

export interface ResourceDefinition {
  key: ResourceKey;
  fields: FieldDefinition[];
  columns: string[];
  display?: Record<string, ColumnDisplay>;
  filters?: FilterDefinition[];
  /** Recherche envoyée au serveur (paramètre q) au lieu d'un filtrage local. */
  serverSearch?: boolean;
  readOnly?: boolean;
  softDeletes?: boolean;
  canEdit?: boolean;
  canCreate?: boolean;
  canDelete?: boolean;
  /** Permissions Spatie requises (le backend vérifie de toute façon). */
  permissions?: {
    create?: string | string[];
    update?: string | string[];
    delete?: string | string[];
  };
}

const ref = (
  key: string,
  relation: RelationKey,
  required = false,
  extra: Partial<FieldDefinition> = {},
): FieldDefinition => ({ key, kind: "relation", relation, required, ...extra });
const text = (key: string, required = false): FieldDefinition => ({
  key,
  kind: "text",
  required,
});
const select = (
  key: string,
  options: string[],
  required = false,
  defaultValue?: string,
  extra: Partial<FieldDefinition> = {},
): FieldDefinition => ({
  key,
  kind: "select",
  options,
  required,
  defaultValue,
  ...extra,
});

const definitions: Record<ResourceKey, ResourceDefinition> = {
  categories: {
    key: "categories",
    fields: [
      ref("parent_id", "categories"),
      text("code", true),
      text("name", true),
      { key: "description", kind: "textarea" },
    ],
    columns: ["code", "name", "parent_id"],
    display: { parent_id: { relation: "categories" } },
    permissions: {
      create: "categories.manage",
      update: "categories.manage",
      delete: "categories.manage",
    },
  },
  folders: {
    key: "folders",
    fields: [
      ref("parent_id", "folders"),
      text("name", true),
      { key: "description", kind: "textarea" },
    ],
    columns: ["name", "parent_id", "user_id", "department_id", "path"],
    display: {
      parent_id: { relation: "folders" },
      user_id: { relation: "users" },
      department_id: { relation: "departments" },
    },
    softDeletes: true,
    permissions: {
      create: "folders.create",
      update: "folders.update",
      delete: "folders.delete",
    },
  },
  tags: {
    key: "tags",
    fields: [
      text("name", true),
      { key: "color", kind: "color", defaultValue: "#465FFF" },
    ],
    columns: ["name", "color"],
    display: { color: { format: "color" } },
    permissions: {
      create: "tags.manage",
      update: "tags.manage",
      delete: "tags.manage",
    },
  },
  documents: {
    key: "documents",
    fields: [
      text("title", true),
      { key: "description", kind: "textarea" },
      ref("folder_id", "folders"),
      ref("category_id", "categories"),
      select("status", ["draft", "active"], true, "active"),
      select(
        "confidentiality",
        ["public", "internal", "confidential"],
        true,
        "internal",
      ),
      { key: "document_date", kind: "date" },
      { key: "tag_ids", kind: "tags", relation: "tags" },
      { key: "file", kind: "file", hint: "documentFile" },
    ],
    columns: [
      "reference",
      "title",
      "tags",
      "category_id",
      "folder_id",
      "status",
      "confidentiality",
      "updated_at",
    ],
    display: {
      tags: { format: "tags" },
      category_id: { relation: "categories", nested: "category" },
      folder_id: { relation: "folders", nested: "folder" },
      status: { format: "badge" },
      confidentiality: { format: "badge" },
      updated_at: { format: "datetime" },
    },
    filters: [
      {
        key: "status",
        options: ["draft", "active", "archived"],
        labels: "values.status",
      },
      { key: "category_id", relation: "categories" },
      { key: "folder_id", relation: "folders" },
      {
        key: "tag_ids",
        kind: "multi",
        relation: "tags",
        matchKey: "tag_match",
      },
      {
        key: "file_type",
        options: ["pdf", "word", "excel", "powerpoint", "image", "text"],
        labels: "filters.fileType",
      },
      {
        key: "period",
        kind: "period",
        options: ["today", "week", "month", "year", "custom"],
        labels: "filters.period",
        allLabel: "filters.all.depositPeriod",
      },
    ],
    serverSearch: true,
    softDeletes: true,
    permissions: {
      create: "documents.create",
      update: "documents.update",
      delete: "documents.delete",
    },
  },
  documentVersions: {
    key: "documentVersions",
    fields: [
      {
        key: "document_id",
        kind: "documentSearch",
        source: "visible",
        required: true,
      },
      { key: "file", kind: "file", required: true },
      { key: "change_note", kind: "textarea" },
    ],
    columns: [
      "document_id",
      "version_number",
      "original_name",
      "mime_type",
      "size",
      "user_id",
      "created_at",
    ],
    display: {
      document_id: { relation: "documents", nested: "document" },
      user_id: { relation: "users", nested: "uploader" },
      size: { format: "bytes" },
      created_at: { format: "datetime" },
    },
    filters: [
      { key: "sort", options: ["oldest", "az", "za"], labels: "filters.sort" },
      {
        key: "period",
        kind: "period",
        options: ["today", "week", "month", "year", "custom"],
        labels: "filters.period",
      },
      {
        key: "file_type",
        options: ["pdf", "word", "excel", "powerpoint", "image", "text"],
        labels: "filters.fileType",
      },
      { key: "category_id", relation: "categories" },
      { key: "user_id", relation: "users" },
    ],
    canEdit: false,
    canDelete: false,
    permissions: { create: "documents.update" },
  },
  shares: {
    key: "shares",
    fields: [
      {
        key: "document_id",
        kind: "documentSearch",
        source: "visible",
        required: false,
        createOnly: true,
      },
      ref("folder_id", "folders", false, { createOnly: true }),
      ref("user_id", "users", false, { createOnly: true }),
      ref("department_id", "departments", false, { createOnly: true }),
      select("access_level", ["view", "download", "edit"], true, "view", {
        hint: "accessLevel",
      }),
      { key: "expires_at", kind: "date", hint: "shareExpiry", future: true },
    ],
    columns: [
      "document_id",
      "folder_id",
      "shared_by",
      "user_id",
      "department_id",
      "access_level",
      "expires_at",
    ],
    display: {
      document_id: { relation: "documents", nested: "document" },
      folder_id: { relation: "folders", nested: "folder" },
      shared_by: { relation: "users", nested: "sharer" },
      user_id: { relation: "users", nested: "recipient" },
      department_id: { relation: "departments", nested: "department" },
      access_level: { format: "badge" },
      expires_at: { format: "datetime", emptyLabel: "noExpiry" },
    },
    filters: [
      { key: "scope", options: ["given", "received"], labels: "filters.scope" },
    ],
    // Un partage se crée depuis la fiche du document (bouton « Partager ») :
    // pas de bouton « Ajouter » sur la page des documents partagés.
    canCreate: false,
    permissions: {
      create: "documents.share",
      update: "documents.share",
      delete: "documents.share",
    },
  },
  shareLinks: {
    key: "shareLinks",
    fields: [
      {
        key: "document_id",
        kind: "documentSearch",
        source: "visible",
        required: true,
        createOnly: true,
      },
      select("access_level", ["view", "download"], true, "download"),
      { key: "password", kind: "password", hint: "linkPassword" },
      { key: "expires_at", kind: "date", hint: "linkExpiry", future: true },
      { key: "max_downloads", kind: "number", min: 1 },
      {
        key: "is_active",
        kind: "boolean",
        defaultValue: "true",
        editOnly: true,
      },
    ],
    columns: [
      "document_id",
      "url",
      "access_level",
      "has_password",
      "download_count",
      "max_downloads",
      "expires_at",
      "is_active",
    ],
    display: {
      document_id: { relation: "documents", nested: "document" },
      url: { format: "url" },
      access_level: { format: "badge" },
      has_password: { format: "boolean" },
      is_active: { format: "boolean" },
      expires_at: { format: "datetime" },
    },
    permissions: {
      create: "documents.share",
      update: "documents.share",
      delete: "documents.share",
    },
  },
  accessRequests: {
    key: "accessRequests",
    fields: [
      { key: "document_id", kind: "documentSearch", required: true },
      select("requested_level", ["view", "download", "edit"], true, "view"),
      { key: "reason", kind: "textarea" },
    ],
    columns: [
      "document_id",
      "user_id",
      "requested_level",
      "reason",
      "status",
      "response",
      "processed_by",
      "created_at",
    ],
    display: {
      document_id: { relation: "documents", nested: "document" },
      user_id: { relation: "users", nested: "requester" },
      processed_by: { relation: "users", nested: "processor" },
      requested_level: { format: "badge" },
      status: { format: "badge" },
      created_at: { format: "datetime" },
    },
    filters: [
      { key: "scope", options: ["mine", "to_review"], labels: "filters.scope" },
      {
        key: "status",
        options: ["pending", "approved", "rejected"],
        labels: "values.status",
      },
    ],
    canEdit: false,
  },
  favorites: {
    key: "favorites",
    fields: [
      {
        key: "document_id",
        kind: "documentSearch",
        source: "visible",
        required: true,
      },
    ],
    columns: ["document_id", "created_at"],
    display: {
      document_id: { relation: "documents", nested: "document" },
      created_at: { format: "datetime" },
    },
    canEdit: false,
  },
  comments: {
    key: "comments",
    fields: [
      {
        key: "document_id",
        kind: "documentSearch",
        source: "visible",
        required: true,
        createOnly: true,
      },
      { key: "body", kind: "textarea", required: true },
    ],
    columns: ["document_id", "user_id", "body", "created_at"],
    display: {
      document_id: { relation: "documents", nested: "document" },
      user_id: { relation: "users", nested: "author" },
      created_at: { format: "datetime" },
    },
    filters: [
      { key: "sort", options: ["oldest", "az", "za"], labels: "filters.sort" },
      {
        key: "period",
        kind: "period",
        options: ["today", "week", "month", "year", "custom"],
        labels: "filters.period",
      },
      {
        key: "file_type",
        options: ["pdf", "word", "excel", "powerpoint", "image", "text"],
        labels: "filters.fileType",
      },
      { key: "category_id", relation: "categories" },
      { key: "user_id", relation: "users" },
    ],
  },
  activityLogs: {
    key: "activityLogs",
    fields: [],
    columns: [
      "created_at",
      "user_id",
      "action",
      "subject_type",
      "subject_id",
      "description",
      "ip_address",
    ],
    display: {
      user_id: { relation: "users", nested: "user" },
      created_at: { format: "datetime" },
    },
    filters: [
      {
        key: "action",
        options: [
          "auth.",
          "document.",
          "folder.",
          "share",
          "access_request.",
          "comment.",
          "user.",
          "role.",
          "permission.",
          "profile.",
        ],
        labels: "filters.action",
      },
      { key: "user_id", relation: "users", permission: "activity-logs.view" },
    ],
    serverSearch: true,
    readOnly: true,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  },
  notifications: {
    key: "notifications",
    fields: [],
    columns: ["title", "message", "created_at", "read_at"],
    display: {
      created_at: { format: "datetime" },
      read_at: { format: "datetime" },
    },
    filters: [{ key: "unread", options: ["1"], labels: "filters.unread" }],
    canCreate: false,
    canEdit: false,
  },
};

export function getResourceDefinition(key: ResourceKey): ResourceDefinition {
  return definitions[key];
}

export const resourceKeys = Object.keys(definitions) as ResourceKey[];
