/**
 * Types des objets renvoyés par l'API Laravel (tables du MLD — docs/mld_ged.png).
 * Les dates sont des chaînes ISO 8601.
 */

export type DocumentStatus = "draft" | "active" | "archived";
export type Confidentiality = "public" | "internal" | "confidential";
export type AccessLevel = "view" | "download" | "edit";
export type AccessRequestStatus = "pending" | "approved" | "rejected";

export interface UserRef {
  id: number;
  name: string;
}

export interface Department {
  id: number;
  name: string;
  code: string;
  description?: string | null;
}

export interface Category {
  id: number;
  parent_id: number | null;
  code: string;
  name: string;
  description?: string | null;
}

export interface Folder {
  id: number;
  parent_id: number | null;
  user_id?: number;
  department_id: number | null;
  name: string;
  description?: string | null;
  path: string | null;
  deleted_at?: string | null;
}

export interface Tag {
  id: number;
  name: string;
  color: string | null;
  /** null = étiquette par défaut ; sinon étiquette personnelle de cet utilisateur */
  user_id?: number | null;
}

export interface DocumentVersion {
  id: number;
  document_id: number;
  user_id: number;
  version_number: number;
  original_name: string;
  mime_type: string;
  extension: string | null;
  size: number;
  checksum: string;
  change_note: string | null;
  created_at: string;
  uploader?: UserRef;
  document?: Pick<GedDocument, "id" | "reference" | "title">;
}

export interface GedDocument {
  id: number;
  reference: string;
  title: string;
  description: string | null;
  folder_id: number | null;
  category_id: number | null;
  user_id: number;
  department_id: number | null;
  status: DocumentStatus;
  confidentiality: Confidentiality;
  document_date: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
  owner?: UserRef;
  category?: Pick<Category, "id" | "name"> | null;
  folder?: Pick<Folder, "id" | "name"> | null;
  department?: Pick<Department, "id" | "name"> | null;
  tags?: Tag[];
  latest_version?: DocumentVersion | null;
  versions?: DocumentVersion[];
  comments?: Comment[];
}

export interface Share {
  id: number;
  document_id: number | null;
  folder_id: number | null;
  shared_by: number;
  user_id: number | null;
  department_id: number | null;
  access_level: AccessLevel;
  expires_at: string | null;
  created_at: string;
  document?: Pick<GedDocument, "id" | "reference" | "title"> | null;
  folder?: Pick<Folder, "id" | "name"> | null;
  sharer?: UserRef | null;
  recipient?: UserRef | null;
  department?: Pick<Department, "id" | "name"> | null;
}

export interface ShareLink {
  id: number;
  document_id: number;
  user_id: number;
  token: string;
  url: string;
  access_level: "view" | "download";
  expires_at: string | null;
  max_downloads: number | null;
  download_count: number;
  is_active: boolean;
  has_password: boolean;
  is_usable: boolean;
  created_at: string;
  document?: Pick<GedDocument, "id" | "reference" | "title"> | null;
  creator?: UserRef | null;
}

export interface AccessRequest {
  id: number;
  document_id: number;
  user_id: number;
  requested_level: AccessLevel;
  reason: string | null;
  status: AccessRequestStatus;
  response: string | null;
  processed_by: number | null;
  processed_at: string | null;
  created_at: string;
  can_review?: boolean;
  document?: Pick<GedDocument, "id" | "reference" | "title" | "user_id"> | null;
  requester?: UserRef | null;
  processor?: UserRef | null;
}

export interface Comment {
  id: number;
  document_id: number;
  user_id: number;
  /** Commentaire auquel celui-ci répond (null = commentaire principal) */
  parent_id?: number | null;
  replies?: Comment[];
  body: string;
  created_at: string;
  updated_at: string;
  author?: UserRef;
  document?: Pick<GedDocument, "id" | "reference" | "title" | "user_id">;
}

export interface Favorite {
  id: number;
  document_id: number;
  user_id: number;
  created_at: string;
  document: GedDocument;
}

export interface ActivityLog {
  id: number;
  user_id: number | null;
  action: string;
  subject_type: string | null;
  subject_id: number | null;
  description: string | null;
  properties: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  user?: UserRef | null;
}

export interface AppNotification {
  id: string;
  type: string;
  data: {
    kind?: string;
    title?: string;
    message?: string;
    document_id?: number | null;
    folder_id?: number | null;
    [key: string]: unknown;
  };
  read_at: string | null;
  created_at: string;
}

export interface Role {
  id: number;
  name: string;
  guard_name: string;
  permission_ids: number[];
  users_count: number;
  is_protected: boolean;
}

export interface Permission {
  id: number;
  name: string;
  guard_name: string;
  roles_count: number;
  is_system: boolean;
}

export interface GedUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  department_id: number | null;
  is_active: boolean;
  avatar_path: string | null;
  last_login_at: string | null;
  department?: Pick<Department, "id" | "name" | "code"> | null;
  roles: { id: number; name: string }[];
  role_ids: number[];
  permission_ids: number[];
}

/** GET /api/lookups */
export interface Lookups {
  departments: Pick<Department, "id" | "name" | "code">[];
  users: {
    id: number;
    name: string;
    email: string;
    department_id: number | null;
    is_active: boolean;
  }[];
  categories: Pick<Category, "id" | "parent_id" | "code" | "name">[];
  folders: Pick<
    Folder,
    "id" | "parent_id" | "name" | "path" | "department_id"
  >[];
  tags: Tag[];
  documents: {
    id: number;
    reference: string;
    title: string;
    status: DocumentStatus;
    user_id: number;
    folder_id: number | null;
  }[];
  roles: { id: number; name: string }[];
  /** Taille maximale réellement acceptée (application + PHP) et formats autorisés */
  upload?: { max_bytes: number; allowed_extensions: string[] };
}

/** GET /api/access-requests/documents?q= */
export interface DocumentSuggestion {
  id: number;
  reference: string;
  title: string;
  confidentiality: string;
  owner: string | null;
  access_level: AccessLevel | null;
  pending: boolean;
}

/** GET /api/public/links/{token}/info */
export interface PublicLinkInfo {
  reference: string | null;
  title: string | null;
  access_level: "view" | "download";
  has_password: boolean;
  expires_at: string | null;
  available: boolean;
  reason: "disabled" | "expired" | "limit_reached" | "unavailable" | null;
  file: {
    name: string;
    mime_type: string;
    size: number;
    inline: boolean;
  } | null;
}

/** GET /api/documents/{id} */
export interface DocumentDetail {
  document: GedDocument & {
    versions: DocumentVersion[];
    comments: Comment[];
    tags: Tag[];
  };
  access_level: AccessLevel | null;
  is_favorite: boolean;
  shares: Share[];
  share_links: ShareLink[];
  can: {
    view: boolean;
    download: boolean;
    update: boolean;
    delete: boolean;
    share: boolean;
    archive: boolean;
  };
}

/** GET /api/dashboard */
export interface DashboardData {
  counts: {
    documents: number;
    by_status: Partial<Record<DocumentStatus, number>> | [];
    by_confidentiality: Partial<Record<Confidentiality, number>> | [];
    my_documents: number;
    folders: number;
    favorites: number;
    shared_with_me: number;
    pending_access_requests: number;
    trash: number;
    unread_notifications: number;
  };
  storage_bytes: number;
  monthly_uploads: { month: string; total: number }[];
  recent_documents: GedDocument[];
  recent_activity: ActivityLog[];
  /** Période choisie (?period=) et période de comparaison */
  /** En-tête et pied de page du rapport PDF (ville et site des e-mails). */
  report?: { city: string; website: string; date: string };
  period: {
    key: DashboardPeriod;
    /** Regroupement du graphique : par heure, par jour ou par mois. */
    unit?: DashboardUnit;
    /** Nombre de jours de la période. */
    days?: number;
    current: { start: string; end: string; now: string };
    previous: { start: string; end: string; same_point: string };
  };
  kpis: {
    documents: { value: number; start_value: number };
    uploads: { value: number; previous: number };
    storage: { value: number; start_value: number };
    access_requests: {
      pending: number;
      received: number;
      previous_received: number;
    };
    downloads: { value: number; previous: number; users: number };
  };
  /** Dépôts par heure / jour / mois ; null = moment pas encore arrivé */
  uploads_series: { current: (number | null)[]; previous: number[] };
  downloads_series: (number | null)[];
  top_downloads: DashboardDocumentStat[];
  top_documents: (DashboardDocumentStat & {
    confidentiality: Confidentiality;
    views: number;
    downloads: number;
    favorites: number;
  })[];
  weekday_activity: { window_days: number; days: number[] };
  classification: { total: number; classified: number; target: number };
}

export type DashboardPeriod = "day" | "week" | "month" | "year" | "custom";

export type DashboardUnit = "hour" | "day" | "month";

export interface DashboardDocumentStat {
  id: number;
  reference: string;
  title: string;
  total?: number;
}

/** GET /api/backups — page Sauvegardes (administrateur) */
export type BackupDestinationStatus =
  "ok" | "empty" | "too_old" | "too_big" | "unreachable" | "not_configured";

export interface BackupArchive {
  path: string;
  name: string;
  date: string;
  size: number;
}

export interface BackupDestinationInfo {
  disk: string;
  label: string;
  status: BackupDestinationStatus;
  error: string | null;
  count: number;
  newest: { date: string; size: number } | null;
  used_bytes: number;
  backups: BackupArchive[];
}

export interface BackupRunResult {
  status: "success" | "partial" | "failed";
  trigger: "scheduled" | "manual" | "command";
  started_at: string;
  finished_at: string;
  succeeded: string[];
  failed: string[];
  failed_labels: string[];
  message: string | null;
  user: string | null;
}

export interface BackupOverviewData {
  settings: {
    time: string;
    contents: { databases: string[]; files: string[] };
    encrypted: boolean;
    retention: {
      all_days: number;
      daily_days: number;
      weekly_weeks: number;
      monthly_months: number;
      yearly_years: number;
    };
    max_storage_bytes: number;
    google_configured: boolean;
    google_folder: string | null;
    backup_name: string;
  };
  destinations: BackupDestinationInfo[];
  requested: {
    at: string;
    user: string | null;
    scheduler_late: boolean;
  } | null;
  running: { started_at: string; trigger: string; user: string | null } | null;
  last: BackupRunResult | null;
  history: ActivityLog[];
}
