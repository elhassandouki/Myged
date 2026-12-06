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

export type ResourceValue = string | number | boolean | null | string[];
export type ResourceRecord = { id: number | string } & Record<
  string,
  ResourceValue
>;
export type FieldKind =
  | "text"
  | "textarea"
  | "number"
  | "select"
  | "relation"
  | "date"
  | "datetime-local"
  | "color"
  | "boolean"
  | "file"
  | "tags";

export interface FieldDefinition {
  key: string;
  kind: FieldKind;
  required?: boolean;
  unique?: boolean;
  defaultValue?: string;
  min?: number;
  relation?:
    | "documents"
    | "folders"
    | "categories"
    | "tags"
    | "users"
    | "departments"
    | "documentVersions"
    | "shares"
    | "accessRequests";
  options?: string[];
}

export interface ResourceDefinition {
  key: ResourceKey;
  fields: FieldDefinition[];
  columns: string[];
  initialRecords: ResourceRecord[];
  readOnly?: boolean;
  softDeletes?: boolean;
  canEdit?: boolean;
  canCreate?: boolean;
  canDelete?: boolean;
}

const ref = (
  key: string,
  relation: FieldDefinition["relation"],
  required = false,
): FieldDefinition => ({ key, kind: "relation", relation, required });
const text = (
  key: string,
  required = false,
  unique = false,
): FieldDefinition => ({ key, kind: "text", required, unique });
const select = (
  key: string,
  options: string[],
  required = false,
  defaultValue?: string,
): FieldDefinition => ({
  key,
  kind: "select",
  options,
  required,
  defaultValue,
});

const definitions: Record<ResourceKey, ResourceDefinition> = {
  categories: {
    key: "categories",
    fields: [
      ref("parent_id", "categories"),
      text("code", true, true),
      text("name", true),
      { key: "description", kind: "textarea" },
      { key: "retention_months", kind: "number" },
    ],
    columns: ["code", "name", "parent_id", "retention_months"],
    initialRecords: [
      {
        id: 1,
        parent_id: null,
        code: "ADM",
        name: "Administratif",
        description: "",
        retention_months: null,
      },
      {
        id: 2,
        parent_id: 1,
        code: "ADM-CTR",
        name: "Contrats",
        description: "",
        retention_months: 120,
      },
      {
        id: 3,
        parent_id: null,
        code: "FIN",
        name: "Comptabilité",
        description: "",
        retention_months: null,
      },
      {
        id: 4,
        parent_id: 3,
        code: "FIN-FAC",
        name: "Factures",
        description: "",
        retention_months: 120,
      },
      {
        id: 5,
        parent_id: null,
        code: "RH-DOS",
        name: "Dossiers du personnel",
        description: "",
        retention_months: 600,
      },
    ],
  },
  folders: {
    key: "folders",
    fields: [
      ref("parent_id", "folders"),
      ref("user_id", "users", true),
      ref("department_id", "departments"),
      text("name", true),
      { key: "description", kind: "textarea" },
    ],
    columns: ["name", "parent_id", "user_id", "department_id", "path"],
    initialRecords: [
      {
        id: 1,
        parent_id: null,
        user_id: 3,
        department_id: 2,
        name: "Ressources humaines",
        description: "",
        path: "/1/",
      },
      {
        id: 2,
        parent_id: 1,
        user_id: 3,
        department_id: 2,
        name: "Contrats 2026",
        description: "",
        path: "/1/2/",
      },
      {
        id: 3,
        parent_id: null,
        user_id: 4,
        department_id: 3,
        name: "Finance",
        description: "",
        path: "/3/",
      },
      {
        id: 4,
        parent_id: 3,
        user_id: 4,
        department_id: 3,
        name: "Factures fournisseurs",
        description: "",
        path: "/3/4/",
      },
    ],
    softDeletes: true,
  },
  tags: {
    key: "tags",
    fields: [text("name", true, true), { key: "color", kind: "color" }],
    columns: ["name", "color"],
    initialRecords: [
      { id: 1, name: "urgent", color: "#DC2626" },
      { id: 2, name: "à signer", color: "#2563EB" },
      { id: 3, name: "2026", color: "#6B7280" },
    ],
  },
  documents: {
    key: "documents",
    fields: [
      text("reference", true, true),
      text("title", true),
      { key: "description", kind: "textarea" },
      ref("folder_id", "folders"),
      ref("category_id", "categories"),
      ref("user_id", "users", true),
      ref("department_id", "departments"),
      select("status", ["draft", "active", "archived"], true, "active"),
      select(
        "confidentiality",
        ["public", "internal", "confidential"],
        true,
        "internal",
      ),
      { key: "document_date", kind: "date" },
      { key: "archived_at", kind: "datetime-local" },
      { key: "retention_until", kind: "date" },
      { key: "content_text", kind: "textarea" },
      { key: "tag_ids", kind: "tags", relation: "tags" },
    ],
    columns: [
      "reference",
      "title",
      "category_id",
      "folder_id",
      "status",
      "confidentiality",
    ],
    initialRecords: [],
    softDeletes: true,
  },
  documentVersions: {
    key: "documentVersions",
    fields: [
      ref("document_id", "documents", true),
      ref("user_id", "users", true),
      {
        key: "version_number",
        kind: "number",
        required: true,
        defaultValue: "1",
        min: 1,
      },
      { key: "original_name", kind: "file", required: true },
      { key: "change_note", kind: "textarea" },
    ],
    columns: [
      "document_id",
      "version_number",
      "original_name",
      "mime_type",
      "size",
      "user_id",
    ],
    initialRecords: [],
    canEdit: false,
  },
  shares: {
    key: "shares",
    fields: [
      ref("document_id", "documents"),
      ref("folder_id", "folders"),
      ref("shared_by", "users", true),
      ref("user_id", "users"),
      ref("department_id", "departments"),
      select("access_level", ["view", "download", "edit"], true, "view"),
      { key: "expires_at", kind: "datetime-local" },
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
    initialRecords: [],
  },
  shareLinks: {
    key: "shareLinks",
    fields: [
      ref("document_id", "documents", true),
      ref("user_id", "users", true),
      { key: "password", kind: "text" },
      select("access_level", ["view", "download"], true, "download"),
      { key: "expires_at", kind: "datetime-local" },
      { key: "max_downloads", kind: "number", min: 1 },
      { key: "download_count", kind: "number", defaultValue: "0", min: 0 },
      { key: "is_active", kind: "boolean", defaultValue: "true" },
    ],
    columns: [
      "document_id",
      "user_id",
      "token",
      "has_password",
      "access_level",
      "download_count",
      "max_downloads",
      "is_active",
    ],
    initialRecords: [],
  },
  accessRequests: {
    key: "accessRequests",
    fields: [
      ref("document_id", "documents", true),
      ref("user_id", "users", true),
      select("requested_level", ["view", "download", "edit"], true, "view"),
      { key: "reason", kind: "textarea" },
      select("status", ["pending", "approved", "rejected"], true, "pending"),
      { key: "response", kind: "textarea" },
      ref("processed_by", "users"),
      { key: "processed_at", kind: "datetime-local" },
    ],
    columns: [
      "document_id",
      "user_id",
      "requested_level",
      "status",
      "processed_by",
      "processed_at",
    ],
    initialRecords: [],
  },
  favorites: {
    key: "favorites",
    fields: [
      ref("user_id", "users", true),
      ref("document_id", "documents", true),
    ],
    columns: ["user_id", "document_id", "created_at"],
    initialRecords: [],
    canEdit: false,
  },
  comments: {
    key: "comments",
    fields: [
      ref("document_id", "documents", true),
      ref("user_id", "users", true),
      { key: "body", kind: "textarea", required: true },
    ],
    columns: ["document_id", "user_id", "body", "created_at"],
    initialRecords: [],
  },
  activityLogs: {
    key: "activityLogs",
    fields: [],
    columns: [
      "user_id",
      "action",
      "subject_type",
      "subject_id",
      "description",
      "created_at",
    ],
    initialRecords: [],
    readOnly: true,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  },
  notifications: {
    key: "notifications",
    fields: [
      text("type", true),
      text("notifiable_type", true),
      text("notifiable_id", true),
      { key: "data", kind: "textarea", required: true },
      { key: "read_at", kind: "datetime-local" },
    ],
    columns: [
      "type",
      "notifiable_type",
      "notifiable_id",
      "data",
      "read_at",
      "created_at",
    ],
    initialRecords: [],
  },
};

export function getResourceDefinition(key: ResourceKey): ResourceDefinition {
  return definitions[key];
}

export const resourceKeys = Object.keys(definitions) as ResourceKey[];
