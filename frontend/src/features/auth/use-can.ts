import { useAuth } from "@/features/auth/use-auth";
import { useCallback } from "react";

/**
 * Vérifie les permissions Spatie renvoyées par GET /api/me.
 * L'administrateur reçoit déjà toutes les permissions côté API ; le contrôle
 * réel reste toujours fait par le backend (policies, Gate) : ceci ne sert
 * qu'à afficher ou masquer des éléments d'interface.
 *
 *   const can = useCan();
 *   can("documents.create")                    // une permission
 *   can(["users.manage", "departments.manage"]) // au moins une
 */
export function useCan() {
  const { user } = useAuth();
  return useCallback(
    (permission?: string | string[]) => {
      if (!permission) return true;
      if (!user) return false;
      if (user.roles.includes("admin")) return true;
      const required = Array.isArray(permission) ? permission : [permission];
      return required.some((name) => user.permissions.includes(name));
    },
    [user],
  );
}
