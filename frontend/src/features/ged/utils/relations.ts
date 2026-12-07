/** Libellés et options des relations (clés étrangères) à partir de /api/lookups. */
import type { Lookups } from "@/features/ged/api/types";
import type { RelationKey, ResourceRecord } from "@/features/ged/resource-data";
import { asText } from "@/features/ged/utils/format";

export interface RelationOption {
  id: number;
  label: string;
}

type LookupRow = { id: number } & Record<string, unknown>;

function rows(lookups: Lookups, relation: RelationKey): LookupRow[] {
  return lookups[relation] as unknown as LookupRow[];
}

/** Libellé lisible d'un enregistrement de référence. */
export function labelOf(
  relation: RelationKey,
  row: Record<string, unknown>,
): string {
  switch (relation) {
    case "documents":
      return row.reference
        ? `${asText(row.reference)} — ${asText(row.title)}`
        : asText(row.title ?? row.id);
    case "categories":
      return row.code
        ? `${asText(row.code)} — ${asText(row.name)}`
        : asText(row.name ?? row.id);
    case "folders":
      return asText(row.name ?? row.id);
    case "users":
      return asText(row.name ?? row.email ?? row.id);
    default:
      return asText(row.name ?? row.title ?? row.id);
  }
}

export function relationLabel(
  lookups: Lookups,
  relation: RelationKey,
  id: unknown,
): string {
  if (id === null || id === undefined || id === "") return "—";
  const row = rows(lookups, relation).find(
    (item) => String(item.id) === asText(id),
  );
  return row ? labelOf(relation, row) : `#${asText(id)}`;
}

/**
 * Options d'une liste déroulante. Pour un dossier ou une catégorie en cours de
 * modification, on exclut l'élément lui-même et ses descendants (pas de cycle).
 */
export function relationOptions(
  lookups: Lookups,
  relation: RelationKey,
  options: { excludeSelfAndDescendantsOf?: ResourceRecord } = {},
): RelationOption[] {
  const self = options.excludeSelfAndDescendantsOf;
  let list = rows(lookups, relation);

  if (self && relation === "folders") {
    const path = asText(self.path, `/${asText(self.id)}/`);
    list = list.filter(
      (row) => row.id !== self.id && !asText(row.path).startsWith(path),
    );
  } else if (self && relation === "categories") {
    const excluded = new Set<number>([Number(self.id)]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const row of list) {
        if (
          row.parent_id !== null &&
          excluded.has(Number(row.parent_id)) &&
          !excluded.has(row.id)
        ) {
          excluded.add(row.id);
          grew = true;
        }
      }
    }
    list = list.filter((row) => !excluded.has(row.id));
  }

  if (relation === "users")
    list = list.filter((row) => row.is_active !== false);

  return list.map((row) => ({
    id: row.id,
    label:
      relation === "folders" && typeof row.path === "string"
        ? "· ".repeat(
            Math.max(0, row.path.split("/").filter(Boolean).length - 1),
          ) + labelOf(relation, row)
        : labelOf(relation, row),
  }));
}
