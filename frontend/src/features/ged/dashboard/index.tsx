/**
 * Tableau de bord GED (remplace le tableau de bord e-commerce du template sur « / »).
 * Données : GET /api/dashboard?period=day|week|month|year, ou
 * period=custom&date_from=…&date_to=… (période personnalisée « du … au … ») ;
 * statistiques filtrées selon les droits de l'utilisateur, comparées à la
 * période précédente de même durée.
 *
 * Export PDF : impression du tableau de bord dans la mise en page E-docyra
 * (report-frame.tsx : en-tête, « Objet », pied de page, rapport centré).
 *
 * Personnalisation : bouton « Personnaliser » → on déplace les widgets par
 * glisser-déposer, on change leur largeur, on les retire (croix) ou on en
 * ajoute (seuls les widgets absents sont proposés). La disposition est
 * enregistrée pour chaque utilisateur sur ce navigateur (layout.ts).
 */
import { PageMeta } from "@/components/shared/page-meta";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown";
import { useAuth } from "@/features/auth/use-auth";
import type { DashboardData, DashboardPeriod } from "@/features/ged/api/types";
import DatePicker from "@/features/ged/components/date-picker";
import { AlertMessage, EmptyState } from "@/features/ged/components/ged-ui";
import { useLocale, useTranslations } from "@/i18n";
import { api, errorMessage } from "@/services/api-client";
import { cn } from "@/utils";
import { useEffect, useRef, useState } from "react";
import DashboardGrid, { type DragHandleProps } from "./dashboard-grid";
import "./dashboard.css";
import { exportDashboardCsv } from "./export";
import {
  DEFAULT_LAYOUT,
  WIDGETS,
  loadLayout,
  saveLayout,
  sizeLabel,
  unusedWidgets,
  type WidgetId,
  type WidgetPlacement,
} from "./layout";
import { PERIODS, rangeLabel } from "./period";
import { ReportFrame } from "./report-frame";
import {
  WIDGET_ICONS,
  renderWidgetContent,
  type WidgetContext,
} from "./widgets";

const PERIOD_KEY = "myged.dashboard.period";
const RANGE_KEY = "myged.dashboard.range";
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

type DateRange = { from: string; to: string };

function initialPeriod(): DashboardPeriod {
  try {
    const value = window.localStorage.getItem(PERIOD_KEY);
    if (
      value &&
      (value === "custom" || (PERIODS as string[]).includes(value))
    ) {
      return value as DashboardPeriod;
    }
  } catch {
    // stockage indisponible
  }
  return "week";
}

/** Dernière période personnalisée choisie (« du … au … »). */
function initialRange(): DateRange {
  try {
    const saved = JSON.parse(
      window.localStorage.getItem(RANGE_KEY) ?? "null",
    ) as Partial<DateRange> | null;
    if (
      saved &&
      ISO_DAY.test(saved.from ?? "") &&
      ISO_DAY.test(saved.to ?? "")
    ) {
      return { from: saved.from!, to: saved.to! };
    }
  } catch {
    // stockage indisponible ou valeur illisible
  }
  return { from: "", to: "" };
}

/** Paramètres de GET /api/dashboard ; null tant que les deux dates manquent. */
function dashboardQuery(
  period: DashboardPeriod,
  range: DateRange,
): string | null {
  if (period !== "custom") return `period=${period}`;
  if (!ISO_DAY.test(range.from) || !ISO_DAY.test(range.to)) return null;
  const [from, to] =
    range.from <= range.to ? [range.from, range.to] : [range.to, range.from];
  return `period=custom&date_from=${from}&date_to=${to}`;
}

/** Impression en clair même si l'interface est en mode sombre. */
function printReport() {
  const root = document.documentElement;
  const dark = root.classList.contains("dark");
  if (dark) root.classList.remove("dark");
  const restore = () => {
    if (dark) root.classList.add("dark");
    window.removeEventListener("afterprint", restore);
  };
  window.addEventListener("afterprint", restore);
  window.print();
  // Certains navigateurs n'envoient pas « afterprint » : on rétablit quand même.
  window.setTimeout(restore, 1000);
}

export default function GedDashboardPage() {
  const t = useTranslations("ged.dashboard");
  const tGed = useTranslations("ged");
  const locale = useLocale();
  const { user } = useAuth();

  const [period, setPeriod] = useState<DashboardPeriod>(initialPeriod);
  const [range, setRange] = useState<DateRange>(initialRange);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null);
  const query = dashboardQuery(period, range);
  const [error, setError] = useState("");

  const [layout, setLayout] = useState<WidgetPlacement[]>(() =>
    loadLayout(user?.id),
  );
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<WidgetPlacement[]>(layout);
  const [entering, setEntering] = useState<Set<WidgetId>>(new Set());
  const [leaving, setLeaving] = useState<WidgetId | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [picked, setPicked] = useState<Set<WidgetId>>(new Set());
  const [live, setLive] = useState("");
  const addButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Période personnalisée incomplète : on garde l'affichage précédent
    if (!query) return;
    let active = true;
    api<DashboardData>(`/dashboard?${query}`)
      .then((result) => {
        if (!active) return;
        setData(result);
        setLoadedQuery(query);
        setError("");
      })
      .catch((err: unknown) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [query]);

  const changeRange = (next: DateRange) => {
    setRange(next);
    try {
      window.localStorage.setItem(RANGE_KEY, JSON.stringify(next));
    } catch {
      // stockage indisponible
    }
  };

  const changePeriod = (next: DashboardPeriod) => {
    setPeriod(next);
    // Première période personnalisée : on part des dates affichées
    if (next === "custom" && !range.from && !range.to && data) {
      changeRange({
        from: data.period.current.start.slice(0, 10),
        to: data.period.current.now.slice(0, 10),
      });
    }
    try {
      window.localStorage.setItem(PERIOD_KEY, next);
    } catch {
      // stockage indisponible
    }
  };

  const shownLayout = editing ? draft : layout;
  const widgetName = (id: WidgetId) => t(`widgets.${id}.title`);
  const available = unusedWidgets(draft);

  // ------------------------------------------------------------ personnalisation
  const startEditing = () => {
    setDraft(layout);
    setEntering(new Set());
    setEditing(true);
  };
  const cancelEditing = () => {
    setDraft(layout);
    setEditing(false);
    setLive(t("edit.cancelled"));
  };
  const saveEditing = () => {
    setLayout(draft);
    saveLayout(user?.id, draft);
    setEditing(false);
    setLive(t("edit.saved"));
  };
  const resetDraft = () => {
    setEntering(
      new Set(
        DEFAULT_LAYOUT.map((item) => item.id).filter(
          (id) => !draft.some((w) => w.id === id),
        ),
      ),
    );
    setDraft(DEFAULT_LAYOUT);
    setLive(t("edit.resetDone"));
  };
  const resizeWidget = (id: WidgetId, size: number) => {
    setDraft((current) =>
      current.map((item) => (item.id === id ? { ...item, size } : item)),
    );
  };
  const removeWidget = (id: WidgetId) => {
    setLeaving(id);
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.setTimeout(
      () => {
        setDraft((current) => current.filter((item) => item.id !== id));
        setLeaving(null);
        setLive(t("edit.removed", { name: widgetName(id) }));
      },
      reduced ? 0 : 180,
    );
  };
  const addWidgets = () => {
    const ids = available.filter((id) => picked.has(id));
    if (!ids.length) return;
    setEntering(new Set(ids));
    setDraft((current) => [
      ...current,
      ...ids.map((id) => ({ id, size: WIDGETS[id].defaultSize })),
    ]);
    setPicked(new Set());
    setPickerOpen(false);
    setLive(t("edit.added", { count: ids.length }));
    window.setTimeout(
      () =>
        addButtonRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "end",
        }),
      60,
    );
  };
  const announce = (kind: string, item: WidgetPlacement, index: number) => {
    setLive(
      t(kind === "dropped" ? "edit.dropped" : "edit.moved", {
        name: widgetName(item.id),
        position: index + 1,
        total: draft.length,
      }),
    );
  };

  // ------------------------------------------------------------ rendu
  const ctx: WidgetContext | null = data
    ? { data, period: data.period.key, locale, t, tGed }
    : null;
  const refreshing = data !== null && query !== null && loadedQuery !== query;
  const subtitle = data
    ? t("subtitle", {
        current: t(`periods.${data.period.key}`),
        currentRange: rangeLabel(
          data.period.key,
          data.period.current.start,
          data.period.current.end,
          locale,
        ),
        previous: t(`previousPeriods.${data.period.key}`),
        previousRange: rangeLabel(
          data.period.key,
          data.period.previous.start,
          data.period.previous.end,
          locale,
        ),
      })
    : t("description");

  const renderWidget = (
    item: WidgetPlacement,
    handle: DragHandleProps,
    dragging: boolean,
  ) => {
    if (!ctx) return null;
    const content = renderWidgetContent(item.id, ctx);
    if (!editing) {
      return (
        <div className="group/widget relative flex flex-1 flex-col [&>*]:flex-1">
          {content}
          <button
            type="button"
            onClick={startEditing}
            aria-label={t("edit.open")}
            title={t("edit.open")}
            className="ged-no-print absolute end-2 top-2 flex size-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 opacity-0 shadow-theme-xs transition group-hover/widget:opacity-100 hover:text-brand-600 focus-visible:opacity-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400 [&_svg]:size-4"
          >
            {WIDGET_ICONS.pen}
          </button>
        </div>
      );
    }
    const definition = WIDGETS[item.id];
    return (
      <div
        className={cn(
          "flex flex-1 flex-col gap-3 rounded-2xl border-[1.5px] border-dashed bg-white/60 p-2.5 transition-colors dark:bg-white/[0.02]",
          dragging
            ? "border-brand-500 bg-white dark:bg-gray-900"
            : "border-gray-300 dark:border-gray-700",
        )}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-drag-handle
            onKeyDown={handle.onKeyDown}
            aria-label={t("edit.move", { name: widgetName(item.id) })}
            aria-describedby="ged-dashboard-drag-help"
            className="flex size-9 shrink-0 cursor-grab items-center justify-center rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 focus-visible:ring-3 focus-visible:ring-brand-500/30 dark:bg-white/5 dark:text-gray-300 [&_svg]:size-5"
          >
            {WIDGET_ICONS.grip}
          </button>
          <span className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold text-gray-800 dark:text-white/90">
            <span className="shrink-0 text-brand-500 [&_svg]:size-4">
              {WIDGET_ICONS[item.id]}
            </span>
            <span className="truncate">{widgetName(item.id)}</span>
          </span>
          <button
            type="button"
            onClick={() => removeWidget(item.id)}
            aria-label={t("edit.remove", { name: widgetName(item.id) })}
            title={t("edit.remove", { name: widgetName(item.id) })}
            className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-400 [&_svg]:size-4"
          >
            {WIDGET_ICONS.x}
          </button>
          {definition.sizes.length > 1 && (
            <div className="flex w-full items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
              {t("edit.width")}
              <div
                role="group"
                aria-label={t("edit.widthOf", { name: widgetName(item.id) })}
                className="inline-flex gap-0.5 rounded-lg bg-gray-100 p-0.5 dark:bg-white/5"
              >
                {definition.sizes.map((size) => {
                  const active = item.size === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      aria-pressed={active}
                      onClick={() => resizeWidget(item.id, size)}
                      className={cn(
                        "h-7 min-w-10 rounded-md px-2 text-xs font-semibold transition",
                        active
                          ? "bg-white text-gray-800 shadow-theme-xs dark:bg-gray-800 dark:text-white"
                          : "text-gray-600 hover:text-gray-800 dark:text-gray-400",
                      )}
                    >
                      {size === 12 ? t("edit.full") : sizeLabel(size)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        <div
          className="ged-widget-preview flex flex-1 flex-col opacity-80 [&>*]:flex-1"
          inert
        >
          {content}
        </div>
      </div>
    );
  };

  const segmentClass = (active: boolean) =>
    cn(
      "h-9 rounded-lg px-2 text-xs font-semibold whitespace-nowrap transition sm:px-3.5 sm:text-sm",
      active
        ? "bg-white text-gray-800 shadow-theme-xs dark:bg-gray-800 dark:text-white"
        : "text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white",
    );

  return (
    <>
      <PageMeta title={t("title")} description={t("description")} />
      <div className="ged-dashboard-print">
        <ReportFrame data={data} locale={locale} t={t}>
          <div className="flex flex-col gap-5">
            <header className="ged-no-print flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-bold tracking-tight text-gray-800 dark:text-white/90">
                  {editing ? t("edit.title") : t("title")}
                </h1>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  {editing ? t("edit.subtitle") : subtitle}
                </p>
                {!editing && (
                  <div
                    role="group"
                    aria-label={t("periodLabel")}
                    className="ged-no-print mt-3 flex w-full flex-wrap gap-0.5 rounded-xl bg-gray-100 p-1 sm:inline-flex sm:w-auto dark:bg-white/5"
                  >
                    {PERIODS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={period === key}
                        onClick={() => changePeriod(key)}
                        className={cn(
                          segmentClass(period === key),
                          "flex-1 sm:flex-none",
                        )}
                      >
                        {t(`periods.${key}`)}
                      </button>
                    ))}
                    <button
                      type="button"
                      aria-pressed={period === "custom"}
                      onClick={() => changePeriod("custom")}
                      className={cn(
                        segmentClass(period === "custom"),
                        "flex-1 sm:flex-none",
                      )}
                    >
                      {t("customTab")}
                    </button>
                  </div>
                )}
                {!editing && period === "custom" && (
                  <div className="ged-no-print mt-3 flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="w-full sm:w-44">
                        <DatePicker
                          value={range.from}
                          onChange={(value) =>
                            changeRange({ ...range, from: value })
                          }
                          placeholder={tGed("filters.dateFrom")}
                          ariaLabel={tGed("filters.dateFrom")}
                        />
                      </div>
                      <span
                        aria-hidden="true"
                        className="hidden text-gray-400 sm:inline rtl:rotate-180"
                      >
                        →
                      </span>
                      <div className="w-full sm:w-44">
                        <DatePicker
                          value={range.to}
                          onChange={(value) =>
                            changeRange({ ...range, to: value })
                          }
                          placeholder={tGed("filters.dateTo")}
                          ariaLabel={tGed("filters.dateTo")}
                        />
                      </div>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {t("customHint")}
                    </p>
                  </div>
                )}
              </div>

              {editing ? (
                <div className="ged-no-print flex shrink-0 flex-wrap items-center gap-2">
                  <Button variant="ghost" type="button" onClick={resetDraft}>
                    {t("edit.reset")}
                  </Button>
                  <Button
                    variant="outline"
                    type="button"
                    onClick={cancelEditing}
                  >
                    {t("edit.cancel")}
                  </Button>
                  <Button type="button" onClick={saveEditing}>
                    <span className="[&_svg]:size-4">{WIDGET_ICONS.check}</span>
                    {t("edit.save")}
                  </Button>
                </div>
              ) : (
                <div className="ged-no-print flex shrink-0 flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    type="button"
                    onClick={startEditing}
                    disabled={!data}
                  >
                    <span className="[&_svg]:size-4">{WIDGET_ICONS.pen}</span>
                    {t("customize")}
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button type="button" disabled={!data}>
                          <span className="[&_svg]:size-4">
                            {WIDGET_ICONS.download}
                          </span>
                          {t("export")}
                        </Button>
                      }
                    />
                    <DropdownMenuContent align="end" className="min-w-56">
                      <DropdownMenuItem
                        onClick={() =>
                          data &&
                          exportDashboardCsv(data, shownLayout, {
                            t,
                            tGed,
                            locale,
                          })
                        }
                      >
                        {WIDGET_ICONS.table}
                        {t("exportCsv")}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={printReport}>
                        {WIDGET_ICONS.printer}
                        {t("exportPdf")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              )}
            </header>

            {editing && (
              <div className="ged-no-print flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300">
                <span className="mt-0.5 shrink-0 [&_svg]:size-4">
                  {WIDGET_ICONS.pen}
                </span>
                <p id="ged-dashboard-drag-help">{t("edit.hint")}</p>
              </div>
            )}

            <AlertMessage>{error}</AlertMessage>

            {!data && !error ? (
              <EmptyState>{tGed("loading")}</EmptyState>
            ) : data ? (
              <div
                className={cn(
                  "transition-opacity duration-300",
                  refreshing && "opacity-70",
                )}
                aria-busy={refreshing}
              >
                {shownLayout.length === 0 && !editing ? (
                  <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-gray-300 p-10 text-center dark:border-gray-700">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {t("edit.emptyDashboard")}
                    </p>
                    <Button type="button" onClick={startEditing}>
                      {t("customize")}
                    </Button>
                  </div>
                ) : (
                  <DashboardGrid
                    layout={shownLayout}
                    editing={editing}
                    onReorder={setDraft}
                    renderWidget={renderWidget}
                    enteringIds={entering}
                    leavingId={leaving}
                    announce={announce}
                  />
                )}

                {editing && (
                  <button
                    ref={addButtonRef}
                    type="button"
                    onClick={() => {
                      setPicked(new Set());
                      setPickerOpen(true);
                    }}
                    disabled={available.length === 0}
                    className="mt-5 flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-gray-300 bg-white px-4 py-8 text-gray-600 transition hover:border-brand-400 hover:text-brand-600 disabled:cursor-not-allowed disabled:opacity-60 dark:border-gray-700 dark:bg-white/[0.02] dark:text-gray-300"
                  >
                    <span className="flex size-10 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-500/10 [&_svg]:size-5">
                      {WIDGET_ICONS.plus}
                    </span>
                    <span className="text-base font-semibold">
                      {t("edit.add")}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {t("edit.addAvailable", {
                        count: available.length,
                        names: available.map(widgetName).join(", "),
                      })}
                    </span>
                  </button>
                )}
              </div>
            ) : null}

            <p aria-live="polite" className="sr-only">
              {live}
            </p>
          </div>
        </ReportFrame>
      </div>

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent>
          <DialogHeader className="pe-10">
            <DialogTitle>{t("edit.pickerTitle")}</DialogTitle>
            <DialogDescription>{t("edit.pickerDescription")}</DialogDescription>
          </DialogHeader>
          {available.length ? (
            <ul className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto">
              {available.map((id) => {
                const checked = picked.has(id);
                return (
                  <li key={id}>
                    <label
                      className={cn(
                        "flex cursor-pointer items-start gap-3.5 rounded-xl border p-4 transition",
                        checked
                          ? "border-brand-500 bg-brand-50/60 dark:bg-brand-500/10"
                          : "border-gray-200 hover:border-gray-300 dark:border-gray-800",
                      )}
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 [&_svg]:size-5">
                        {WIDGET_ICONS[id]}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="text-sm font-semibold text-gray-800 dark:text-white/90">
                          {widgetName(id)}
                        </span>
                        <span className="text-sm text-gray-600 dark:text-gray-400">
                          {t(`widgets.${id}.description`)}
                        </span>
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {t("edit.defaultWidth", {
                            size:
                              WIDGETS[id].defaultSize === 12
                                ? t("edit.full")
                                : sizeLabel(WIDGETS[id].defaultSize),
                          })}
                        </span>
                      </span>
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(value) =>
                          setPicked((current) => {
                            const next = new Set(current);
                            if (value) next.add(id);
                            else next.delete(id);
                            return next;
                          })
                        }
                        aria-label={widgetName(id)}
                      />
                    </label>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState>{t("edit.pickerEmpty")}</EmptyState>
          )}
          <DialogFooter className="mx-0 mb-0 p-0 pt-2">
            <Button
              variant="outline"
              type="button"
              onClick={() => setPickerOpen(false)}
            >
              {t("edit.cancel")}
            </Button>
            <Button
              type="button"
              onClick={addWidgets}
              disabled={picked.size === 0}
            >
              {t("edit.addSelected", { count: picked.size })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
