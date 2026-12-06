const API_URL = (
  import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000"
).replace(/\/$/, "");

type ApiOptions = RequestInit & { csrf?: boolean };

export async function api<T>(
  path: string,
  options: ApiOptions = {},
): Promise<T> {
  const { csrf, ...requestOptions } = options;
  if (csrf) {
    const csrfResponse = await fetch(`${API_URL}/sanctum/csrf-cookie`, {
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    if (!csrfResponse.ok)
      throw new Error("Could not initialize a secure session.");
  }

  const xsrf = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith("XSRF-TOKEN="))
    ?.slice("XSRF-TOKEN=".length);
  const headers = new Headers(requestOptions.headers);
  headers.set("Accept", "application/json");
  if (
    requestOptions.body &&
    !(requestOptions.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }
  if (xsrf) headers.set("X-XSRF-TOKEN", decodeURIComponent(xsrf));
  const response = await fetch(`${API_URL}/api${path}`, {
    ...requestOptions,
    credentials: "include",
    headers,
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string;
      errors?: Record<string, string[]>;
    } | null;
    const firstError = body?.errors && Object.values(body.errors)[0]?.[0];
    throw new Error(
      firstError ?? body?.message ?? `Request failed (${response.status}).`,
    );
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
