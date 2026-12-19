/**
 * Disposition personnalisable du tableau de bord : catalogue des widgets,
 * calcul d'une grille homogène et sauvegarde par utilisateur.
 *
 * La grille fait 12 colonnes. Chaque widget a une largeur choisie parmi
 * celles qu'il accepte ; les widgets sont rangés ligne par ligne dans l'ordre
 * choisi et, si une ligne n'est pas pleine, ses widgets sont élargis pour la
 * remplir. Toutes les lignes sont donc complètes, quel que soit l'ordre.
 */

export type WidgetId =
  | "kpi-documents"
  | "kpi-uploads"
  | "kpi-storage"
  | "kpi-requests"
  | "quick-access"
  | "uploads-chart"
  | "weekday"
  | "classification"
  | "confidentiality"
  | "status"
  | "top-documents"
  | "recent-activity"
  | "recent-documents"
  | "downloads";

export interface WidgetPlacement {
  id: WidgetId;
  /** Largeur choisie, en colonnes sur 12 (grand écran) */
  size: number;
}

export interface WidgetDefinition {
  id: WidgetId;
  sizes: number[];
  defaultSize: number;
}

const KPI = [3, 4, 6];
const CARD = [4, 6, 8, 12];
const WIDE = [6, 8, 12];

export const WIDGETS: Record<WidgetId, WidgetDefinition> = {
  "kpi-documents": { id: "kpi-documents", sizes: KPI, defaultSize: 3 },
  "kpi-uploads": { id: "kpi-uploads", sizes: KPI, defaultSize: 3 },
  "kpi-storage": { id: "kpi-storage", sizes: KPI, defaultSize: 3 },
  "kpi-requests": { id: "kpi-requests", sizes: KPI, defaultSize: 3 },
  "quick-access": { id: "quick-access", sizes: [6, 12], defaultSize: 12 },
  "uploads-chart": { id: "uploads-chart", sizes: CARD, defaultSize: 8 },
  weekday: { id: "weekday", sizes: CARD, defaultSize: 4 },
  classification: { id: "classification", sizes: CARD, defaultSize: 4 },
  confidentiality: { id: "confidentiality", sizes: CARD, defaultSize: 4 },
  status: { id: "status", sizes: CARD, defaultSize: 4 },
  "top-documents": { id: "top-documents", sizes: WIDE, defaultSize: 8 },
  "recent-activity": { id: "recent-activity", sizes: CARD, defaultSize: 4 },
  "recent-documents": { id: "recent-documents", sizes: WIDE, defaultSize: 8 },
  downloads: { id: "downloads", sizes: CARD, defaultSize: 4 },
};

export const DEFAULT_LAYOUT: WidgetPlacement[] = (
  [
    "kpi-documents",
    "kpi-uploads",
    "kpi-storage",
    "kpi-requests",
    "quick-access",
    "uploads-chart",
    "weekday",
    "classification",
    "confidentiality",
    "status",
    "top-documents",
    "recent-activity",
    "recent-documents",
    "downloads",
  ] as WidgetId[]
).map((id) => ({ id, size: WIDGETS[id].defaultSize }));

/** Libellé d'une largeur (fraction de la ligne). */
export function sizeLabel(size: number): string {
  return (
    { 3: "1/4", 4: "1/3", 6: "1/2", 8: "2/3", 12: "1/1" }[size] ?? `${size}/12`
  );
}

/** Largeur sur écran moyen (tablette) : deux colonnes au plus. */
function mediumSize(size: number): number {
  return size >= 8 ? 12 : 6;
}

/**
 * Range les widgets par lignes de 12 colonnes et élargit ceux d'une ligne
 * incomplète pour qu'elle soit pleine. Renvoie la largeur finale de chacun.
 */
export function packRows(sizes: number[]): number[] {
  const result = [...sizes];
  let row: number[] = [];
  let used = 0;

  const closeRow = () => {
    const free = 12 - used;
    if (row.length && free > 0) {
      const extra = Math.floor(free / row.length);
      let rest = free - extra * row.length;
      // Le reste va aux derniers widgets de la ligne
      for (let i = row.length - 1; i >= 0; i -= 1) {
        result[row[i]] += extra + (rest > 0 ? 1 : 0);
        if (rest > 0) rest -= 1;
      }
    }
    row = [];
    used = 0;
  };

  sizes.forEach((size, index) => {
    const span = Math.min(12, Math.max(1, size));
    if (used + span > 12) closeRow();
    row.push(index);
    used += span;
    result[index] = span;
  });
  closeRow();
  return result;
}

export interface PackedWidget extends WidgetPlacement {
  /** Largeur finale sur grand écran / écran moyen */
  spanXl: number;
  spanMd: number;
}

export function packLayout(layout: WidgetPlacement[]): PackedWidget[] {
  const xl = packRows(layout.map((item) => item.size));
  const md = packRows(layout.map((item) => mediumSize(item.size)));
  return layout.map((item, index) => ({
    ...item,
    spanXl: xl[index],
    spanMd: md[index],
  }));
}

/** Nettoie une disposition lue (widgets inconnus, doublons, largeurs invalides). */
export function sanitizeLayout(value: unknown): WidgetPlacement[] | null {
  if (!Array.isArray(value)) return null;
  const seen = new Set<WidgetId>();
  const result: WidgetPlacement[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const id = (entry as { id?: unknown }).id as WidgetId;
    const definition = WIDGETS[id];
    if (!definition || seen.has(id)) continue;
    const size = Number((entry as { size?: unknown }).size);
    seen.add(id);
    result.push({
      id,
      size: definition.sizes.includes(size) ? size : definition.defaultSize,
    });
  }
  return result;
}

const storageKey = (userId: number | string | undefined) =>
  `myged.dashboard.layout.v1.${userId ?? "anonymous"}`;

/** Disposition enregistrée sur ce navigateur pour cet utilisateur. */
export function loadLayout(
  userId: number | string | undefined,
): WidgetPlacement[] {
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (raw) {
      const layout = sanitizeLayout(JSON.parse(raw));
      if (layout) return layout;
    }
  } catch {
    // stockage indisponible ou valeur illisible : disposition par défaut
  }
  return DEFAULT_LAYOUT;
}

export function saveLayout(
  userId: number | string | undefined,
  layout: WidgetPlacement[],
): void {
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(layout));
  } catch {
    // stockage indisponible : la disposition reste valable pour la session
  }
}

/** Widgets absents de la disposition (proposés dans « Ajouter un widget »). */
export function unusedWidgets(layout: WidgetPlacement[]): WidgetId[] {
  const used = new Set(layout.map((item) => item.id));
  return DEFAULT_LAYOUT.map((item) => item.id).filter((id) => !used.has(id));
}
