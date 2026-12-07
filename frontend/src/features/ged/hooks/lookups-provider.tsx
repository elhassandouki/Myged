import type { Lookups } from "@/features/ged/api/types";
import { api, errorMessage } from "@/services/api-client";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { emptyLookups, LookupsContext } from "./lookups-context";

/**
 * Charge une fois GET /api/lookups (départements, utilisateurs, catégories,
 * dossiers, tags, documents visibles, rôles) pour les listes déroulantes et
 * l'affichage des libellés. Monté dans le layout authentifié.
 */
export function LookupsProvider({ children }: { children: ReactNode }) {
  const [lookups, setLookups] = useState<Lookups>(emptyLookups);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      const data = await api<Lookups>("/lookups");
      setLookups({ ...emptyLookups, ...data });
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo(
    () => ({ lookups, loading, error, reload }),
    [lookups, loading, error, reload],
  );

  return (
    <LookupsContext.Provider value={value}>{children}</LookupsContext.Provider>
  );
}
