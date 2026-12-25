/**
 * Export CSV du tableau de bord (données de la période affichée).
 * Séparateur « ; » et BOM UTF-8 : le fichier s'ouvre directement dans Excel.
 */
import type { DashboardData } from "@/features/ged/api/types";
import { formatBytes } from "@/features/ged/utils/format";
import type { WidgetPlacement } from "./layout";
import { axisLabels, previousBucketLabel, rangeLabel } from "./period";

type Translate = (
  key: string,
  values?: Record<string, string | number | Date>,
) => string;

const cell = (value: unknown) => {
  const text = value === null || value === undefined ? "" : String(value);
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export function exportDashboardCsv(
  data: DashboardData,
  layout: WidgetPlacement[],
  { t, tGed, locale }: { t: Translate; tGed: Translate; locale: string },
): void {
  const key = data.period.key;
  const rows: unknown[][] = [];
  const shown = new Set(layout.map((item) => item.id));

  rows.push([t("title")]);
  rows.push([
    t(`periods.${key}`),
    rangeLabel(key, data.period.current.start, data.period.current.end, locale),
  ]);
  rows.push([
    t(`previousNames.${key}`),
    rangeLabel(
      key,
      data.period.previous.start,
      data.period.previous.end,
      locale,
    ),
  ]);
  rows.push([]);

  rows.push([t("csv.indicator"), t(`periods.${key}`), t("csv.reference")]);
  const k = data.kpis;
  rows.push([
    t("widgets.kpi-documents.title"),
    k.documents.value,
    `${k.documents.start_value} (${t(`startOf.${key}`)})`,
  ]);
  rows.push([
    t("widgets.kpi-uploads.title"),
    k.uploads.value,
    `${k.uploads.previous} (${t(`comparePoint.${key}`)})`,
  ]);
  rows.push([
    t("widgets.kpi-storage.title"),
    formatBytes(k.storage.value),
    `${formatBytes(k.storage.start_value)} (${t(`startOf.${key}`)})`,
  ]);
  rows.push([
    t("widgets.kpi-requests.title"),
    k.access_requests.pending,
    `${k.access_requests.received} / ${k.access_requests.previous_received}`,
  ]);
  rows.push([
    t("widgets.downloads.title"),
    k.downloads.value,
    `${k.downloads.previous} (${t(`comparePoint.${key}`)})`,
  ]);
  rows.push([t("csv.downloadUsers"), k.downloads.users, ""]);
  rows.push([
    t("widgets.classification.title"),
    `${data.classification.classified} / ${data.classification.total}`,
    t("classification.target", { target: data.classification.target }),
  ]);
  rows.push([]);

  const labels = axisLabels(
    key,
    data.period.current.start,
    data.uploads_series.previous.length,
    locale,
    data.period.unit,
  );
  rows.push([
    t("widgets.uploads-chart.title"),
    t(`periods.${key}`),
    t(`previousNames.${key}`),
    t("csv.previousDate"),
    t("widgets.downloads.title"),
  ]);
  labels.forEach((label, index) => {
    rows.push([
      label,
      data.uploads_series.current[index] ?? "",
      data.uploads_series.previous[index] ?? 0,
      previousBucketLabel(
        key,
        data.period.previous.start,
        index,
        locale,
        data.period.unit,
      ),
      data.downloads_series[index] ?? "",
    ]);
  });
  rows.push([]);

  if (shown.has("top-documents") || data.top_documents.length) {
    rows.push([t("widgets.top-documents.title")]);
    rows.push([
      tGed("fields.reference"),
      tGed("fields.title"),
      t("top.views"),
      t("top.downloads"),
      t("top.favorites"),
    ]);
    data.top_documents.forEach((row) =>
      rows.push([
        row.reference,
        row.title,
        row.views,
        row.downloads,
        row.favorites,
      ]),
    );
    rows.push([]);
  }

  rows.push([t("widgets.status.title")]);
  (["active", "draft", "archived"] as const).forEach((status) => {
    rows.push([
      tGed(`values.status.${status}`),
      Number((data.counts.by_status as Record<string, number>)[status] ?? 0),
    ]);
  });
  rows.push([]);
  rows.push([t("widgets.confidentiality.title")]);
  (["public", "internal", "confidential"] as const).forEach((level) => {
    rows.push([
      tGed(`values.confidentiality.${level}`),
      Number(
        (data.counts.by_confidentiality as Record<string, number>)[level] ?? 0,
      ),
    ]);
  });

  const csv =
    "\uFEFF" + rows.map((row) => row.map(cell).join(";")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download =
    key === "custom"
      ? `tableau-de-bord-${data.period.current.start.slice(0, 10)}-au-${data.period.current.end.slice(0, 10)}.csv`
      : `tableau-de-bord-${key}-${data.period.current.now.slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
