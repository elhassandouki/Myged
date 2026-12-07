import type { Lookups } from "@/features/ged/api/types";
import { createContext } from "react";

export const emptyLookups: Lookups = {
  departments: [],
  users: [],
  categories: [],
  folders: [],
  tags: [],
  documents: [],
  roles: [],
};

export interface LookupsContextValue {
  lookups: Lookups;
  loading: boolean;
  error: string;
  /** À appeler après une création / suppression qui change une liste de référence. */
  reload: () => Promise<void>;
}

export const LookupsContext = createContext<LookupsContextValue | null>(null);
