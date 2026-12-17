import { API_URL } from "@/services/api-client";

/** URL publique d'un avatar (disque « public » Laravel, nécessite `php artisan storage:link`). */
export function avatarUrl(path: string | null | undefined): string {
  return path ? `${API_URL}/storage/${path}` : "/images/user/owner.png";
}

/** Initiales d'un nom (« Salma Bennani » → « SB ») pour un avatar sans photo. */
export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}
