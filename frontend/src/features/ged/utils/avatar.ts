import { API_URL } from "@/services/api-client";

/** URL publique d'un avatar (disque « public » Laravel, nécessite `php artisan storage:link`). */
export function avatarUrl(path: string | null | undefined): string {
  return path ? `${API_URL}/storage/${path}` : "/images/user/owner.png";
}
