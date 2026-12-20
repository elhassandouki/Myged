/**
 * Client HTTP de l'API Laravel (Sanctum, authentification SPA par cookie de session).
 *
 * - `credentials: "include"` : envoie le cookie de session Laravel ;
 * - pour toute requête qui modifie des données (POST, PUT, PATCH, DELETE), le jeton
 *   CSRF est initialisé via /sanctum/csrf-cookie puis renvoyé dans X-XSRF-TOKEN ;
 * - une réponse 419 (jeton expiré) est rejouée une fois après rafraîchissement du jeton ;
 * - une réponse 401 émet l'événement `myged:unauthorized` (l'AuthProvider déconnecte).
 */
export const API_URL = (
  import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000"
).replace(/\/$/, "");

export const UNAUTHORIZED_EVENT = "myged:unauthorized";

type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue | QueryValue[]>;

type ApiOptions = RequestInit & {
  /** Forcer (true) ou désactiver (false) l'initialisation CSRF. Par défaut : auto. */
  csrf?: boolean;
  query?: QueryParams;
};

/** Erreur d'API : statut HTTP + erreurs de validation Laravel éventuelles. */
export class ApiError extends Error {
  readonly status: number;
  readonly errors: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    errors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

/** Réponse paginée standard de Laravel (LengthAwarePaginator). */
export interface Paginated<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
}

export function buildUrl(path: string, query?: QueryParams): string {
  const url = new URL(`${API_URL}/api${path}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== null && item !== undefined && item !== "")
          url.searchParams.append(`${key}[]`, String(item));
      }
    } else if (value !== null && value !== undefined && value !== "") {
      url.searchParams.set(
        key,
        typeof value === "boolean" ? (value ? "1" : "0") : String(value),
      );
    }
  }
  return url.toString();
}

function readXsrfToken(): string | undefined {
  const raw = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith("XSRF-TOKEN="))
    ?.slice("XSRF-TOKEN=".length);
  return raw ? decodeURIComponent(raw) : undefined;
}

async function refreshCsrfCookie(): Promise<void> {
  const response = await fetch(`${API_URL}/sanctum/csrf-cookie`, {
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  if (!response.ok)
    throw new ApiError(
      "Could not initialize a secure session.",
      response.status,
    );
}

async function toApiError(response: Response): Promise<ApiError> {
  const raw = await response.text().catch(() => "");
  type ErrorBody = { message?: string; errors?: Record<string, string[]> };
  let body: ErrorBody | null = null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null) body = parsed as ErrorBody;
  } catch {
    // PHP startup errors and fatal errors can return HTML even for API requests.
  }
  const errors = body?.errors ?? {};
  const firstError = Object.values(errors)[0]?.[0];
  const readableBody = raw
    .replace(/<br\s*\/?\s*>/gi, " ")
    .replace(/<\/(?:p|div|b|h[1-6])\s*>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&#x0*27;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500);
  return new ApiError(
    firstError ?? body?.message ?? readableBody ?? `Request failed (${response.status}).`,
    response.status,
    errors,
  );
}

async function send(path: string, options: ApiOptions): Promise<Response> {
  const { csrf, query, ...requestOptions } = options;
  const method = (requestOptions.method ?? "GET").toUpperCase();
  const needsCsrf = csrf ?? !["GET", "HEAD", "OPTIONS"].includes(method);

  const doFetch = async () => {
    const headers = new Headers(requestOptions.headers);
    headers.set("Accept", "application/json");
    headers.set("X-Requested-With", "XMLHttpRequest");
    if (
      requestOptions.body &&
      !(requestOptions.body instanceof FormData) &&
      !headers.has("Content-Type")
    ) {
      headers.set("Content-Type", "application/json");
    }
    const xsrf = readXsrfToken();
    if (xsrf) headers.set("X-XSRF-TOKEN", xsrf);
    return fetch(buildUrl(path, query), {
      ...requestOptions,
      method,
      credentials: "include",
      headers,
    });
  };

  if (needsCsrf && (csrf === true || !readXsrfToken()))
    await refreshCsrfCookie();

  let response = await doFetch();
  if (response.status === 419 && needsCsrf) {
    // Jeton CSRF expiré : on le renouvelle et on rejoue la requête une fois.
    await refreshCsrfCookie();
    response = await doFetch();
  }
  if (response.status === 401 && !["/me", "/login"].includes(path)) {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
  return response;
}

export async function api<T>(
  path: string,
  options: ApiOptions = {},
): Promise<T> {
  const response = await send(path, options);
  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return undefined as T;
  const fallbackResponse = response.clone();
  try {
    return (await response.json()) as T;
  } catch {
    throw await toApiError(fallbackResponse);
  }
}

/** Sérialise un objet en FormData (tableaux → `cle[]`, booléens → 1/0, null ignoré). */
export function toFormData(values: Record<string, unknown>): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === undefined) continue;
    if (value instanceof Blob) form.append(key, value);
    else if (Array.isArray(value))
      for (const item of value) form.append(`${key}[]`, String(item));
    else if (typeof value === "boolean") form.append(key, value ? "1" : "0");
    else if (typeof value === "object") form.append(key, JSON.stringify(value));
    else form.append(key, String(value as string | number));
  }
  return form;
}

function filenameFrom(response: Response, fallback: string): string {
  const header = response.headers.get("Content-Disposition") ?? "";
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(header)?.[1];
  if (utf8) return decodeURIComponent(utf8.replace(/"/g, ""));
  const plain = /filename="?([^";]+)"?/i.exec(header)?.[1];
  return plain ?? fallback;
}

/** Récupère un fichier protégé (cookie de session) sous forme de Blob. */
export async function apiBlob(
  path: string,
  query?: QueryParams,
): Promise<{ blob: Blob; filename: string }> {
  const response = await send(path, { query });
  if (!response.ok) throw await toApiError(response);
  return {
    blob: await response.blob(),
    filename: filenameFrom(response, "document"),
  };
}

/** Envoie un formulaire JSON et récupère le fichier renvoyé (ex. lien public protégé). */
export async function apiPostBlob(
  path: string,
  body: Record<string, unknown>,
): Promise<{ blob: Blob; filename: string }> {
  const response = await send(path, {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await toApiError(response);
  return {
    blob: await response.blob(),
    filename: filenameFrom(response, "document"),
  };
}

/** Types qu'un navigateur peut afficher sans risque (jamais HTML ni SVG). */
export const SAFE_PREVIEW_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/gif",
  "text/plain",
];

export const isSafePreview = (blob: Blob) =>
  SAFE_PREVIEW_TYPES.includes(blob.type.split(";")[0].trim().toLowerCase());

/** Enregistre un Blob déjà récupéré sous le nom donné. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Télécharge un fichier protégé et déclenche l'enregistrement dans le navigateur. */
export async function apiDownload(
  path: string,
  query?: QueryParams,
): Promise<void> {
  const { blob, filename } = await apiBlob(path, query);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Ouvre un fichier protégé dans un nouvel onglet (aperçu PDF, image, texte…). */
export async function apiOpenInNewTab(
  path: string,
  query?: QueryParams,
): Promise<void> {
  const preview = window.open("", "_blank");
  try {
    const { blob, filename } = await apiBlob(path, query);
    // Un fichier HTML ou SVG ouvert ici s'exécuterait avec la session de
    // l'utilisateur : seuls PDF, images et texte s'affichent, le reste se télécharge.
    if (!isSafePreview(blob)) {
      preview?.close();
      saveBlob(blob, filename);
      return;
    }
    const url = URL.createObjectURL(blob);
    if (preview) preview.location.href = url;
    else window.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    preview?.close();
    throw error;
  }
}

/** Message lisible pour une erreur quelconque. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
