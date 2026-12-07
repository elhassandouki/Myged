import { useContext } from "react";
import { LookupsContext } from "./lookups-context";

export function useLookups() {
  const context = useContext(LookupsContext);
  if (!context)
    throw new Error("useLookups must be used within LookupsProvider");
  return context;
}
