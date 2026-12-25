/**
 * Widgets du tableau de bord GED. Chacun lit les données de GET /api/dashboard
 * et suit la période choisie (aujourd'hui, semaine, mois, année).
 */
import type { DashboardData, DashboardPeriod } from "@/features/ged/api/types";
import { EmptyState, ValueBadge } from "@/features/ged/components/ged-ui";
import { formatBytes, formatDateTime } from "@/features/ged/utils/format";
import { cn } from "@/utils";
import { PageLoader } from "@/components/shared/page-loader";
import { lazyWithReload } from "@/utils/lazy-with-reload";
import { Suspense, type ReactNode, type SVGProps } from "react";
import { Link } from "react-router";
import {
  AnimatedNumber,
  Gauge,
  MiniBars,
  SegmentBar,
  WeekdayBars,
} from "./charts";
import type { WidgetId } from "./layout";
import {
  axisLabels,
  formatNumber,
  percentChange,
  previousBucketLabel,
  rangeLabel,
  type Trend,
} from "./period";

// MYGED : ApexCharts n'est téléchargé que lorsque la courbe des dépôts s'affiche.
const UploadsChart = lazyWithReload(() => import("./uploads-chart"));

type Translate = (
  key: string,
  values?: Record<string, string | number | Date>,
) => string;

export interface WidgetContext {
  data: DashboardData;
  period: DashboardPeriod;
  locale: string;
  /** ged.dashboard */
  t: Translate;
  /** ged */
  tGed: Translate;
}

// ------------------------------------------------------------------ icônes

function Svg({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export const WIDGET_ICONS: Record<
  | WidgetId
  | "grip"
  | "pen"
  | "x"
  | "plus"
  | "check"
  | "download"
  | "printer"
  | "table",
  ReactNode
> = {
  "kpi-documents": (
    <Svg>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </Svg>
  ),
  "kpi-uploads": (
    <Svg>
      <path d="M12 16V4M7 9l5-5 5 5" />
      <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </Svg>
  ),
  "kpi-storage": (
    <Svg>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
    </Svg>
  ),
  "kpi-requests": (
    <Svg>
      <rect x="4" y="10" width="16" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </Svg>
  ),
  "quick-access": (
    <Svg>
      <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
    </Svg>
  ),
  "uploads-chart": (
    <Svg>
      <path d="M4 19V5M4 19h16" />
      <path d="m7 14 4-4 3 3 5-6" />
    </Svg>
  ),
  weekday: (
    <Svg>
      <path d="M6 20V10M12 20V4M18 20v-7" />
    </Svg>
  ),
  classification: (
    <Svg>
      <path d="M4 16a8 8 0 1 1 16 0" />
      <path d="m12 16 4-5" />
    </Svg>
  ),
  confidentiality: (
    <Svg>
      <path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6z" />
    </Svg>
  ),
  status: (
    <Svg>
      <path d="M12 3v9h9" />
      <circle cx="12" cy="12" r="9" />
    </Svg>
  ),
  "top-documents": (
    <Svg>
      <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />
    </Svg>
  ),
  "recent-activity": (
    <Svg>
      <path d="M3 12h4l3-8 4 16 3-8h4" />
    </Svg>
  ),
  "recent-documents": (
    <Svg>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Svg>
  ),
  downloads: (
    <Svg>
      <path d="M12 4v12M7 11l5 5 5-5" />
      <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </Svg>
  ),
  grip: (
    <Svg>
      <circle cx="9" cy="6" r="1.2" />
      <circle cx="15" cy="6" r="1.2" />
      <circle cx="9" cy="12" r="1.2" />
      <circle cx="15" cy="12" r="1.2" />
      <circle cx="9" cy="18" r="1.2" />
      <circle cx="15" cy="18" r="1.2" />
    </Svg>
  ),
  pen: (
    <Svg>
      <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" />
      <path d="m13.5 6.5 4 4" />
    </Svg>
  ),
  x: (
    <Svg>
      <path d="M6 6l12 12M18 6 6 18" />
    </Svg>
  ),
  plus: (
    <Svg>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  ),
  check: (
    <Svg>
      <path d="m5 12 5 5L20 7" />
    </Svg>
  ),
  download: (
    <Svg>
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </Svg>
  ),
  printer: (
    <Svg>
      <path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2" />
      <path d="M7 14h10v7H7z" />
    </Svg>
  ),
  table: (
    <Svg>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 10h18M9 10v10" />
    </Svg>
  ),
};

// ------------------------------------------------------------------ éléments communs

export function WidgetCard({
  title,
  subtitle,
  action,
  children,
  className,
  padded = true,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <section
      className={cn(
        "flex min-w-0 flex-col gap-4 rounded-2xl border border-gray-200 bg-white shadow-theme-xs dark:border-gray-800 dark:bg-white/[0.03]",
        padded ? "p-5 md:p-6" : "pt-5 md:pt-6",
        className,
      )}
    >
      <div
        className={cn(
          "flex items-start justify-between gap-3",
          !padded && "px-5 md:px-6",
        )}
      >
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {subtitle}
            </p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

const PILL: Record<Trend | "neutral" | "bad", string> = {
  up: "bg-green-50 text-green-700 dark:bg-green-500/15 dark:text-green-400",
  new: "bg-green-50 text-green-700 dark:bg-green-500/15 dark:text-green-400",
  down: "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-400",
  bad: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  flat: "bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-gray-300",
  neutral: "bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-gray-300",
};

function Pill({
  tone,
  children,
}: {
  tone: keyof typeof PILL;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap transition-colors duration-300",
        PILL[tone],
      )}
    >
      {children}
    </span>
  );
}

function TrendPill({
  current,
  previous,
  ctx,
}: {
  current: number;
  previous: number;
  ctx: WidgetContext;
}) {
  const change = percentChange(current, previous, ctx.locale);
  const arrow =
    change.trend === "up" ? "↑" : change.trend === "down" ? "↓" : "";
  return (
    <Pill tone={change.trend}>
      {change.trend === "new"
        ? ctx.t("kpi.new")
        : `${arrow} ${change.label}`.trim()}
    </Pill>
  );
}

function SeeAll({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="shrink-0 text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
    >
      {label}
    </Link>
  );
}

function Kpi({
  id,
  title,
  value,
  pill,
  sub,
}: {
  id: WidgetId;
  title: string;
  value: ReactNode;
  pill: ReactNode;
  sub: string;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-theme-xs dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="truncate text-sm font-semibold text-gray-800 dark:text-white/90">
          {title}
        </h2>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 [&_svg]:size-5">
          {WIDGET_ICONS[id]}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-3xl font-bold tracking-tight text-gray-800 tabular-nums dark:text-white/90">
          {value}
        </p>
        {pill}
      </div>
      <p className="text-xs text-gray-500 dark:text-gray-400">{sub}</p>
    </section>
  );
}

// ------------------------------------------------------------------ widgets

function KpiDocuments({ ctx }: { ctx: WidgetContext }) {
  const { value, start_value } = ctx.data.kpis.documents;
  return (
    <Kpi
      id="kpi-documents"
      title={ctx.t("widgets.kpi-documents.title")}
      value={
        <AnimatedNumber
          value={value}
          format={(v) => formatNumber(v, ctx.locale)}
        />
      }
      pill={<TrendPill current={value} previous={start_value} ctx={ctx} />}
      sub={ctx.t("kpi.startSub", {
        value: formatNumber(start_value, ctx.locale),
        when: ctx.t(`startOf.${ctx.period}`),
      })}
    />
  );
}

function KpiUploads({ ctx }: { ctx: WidgetContext }) {
  const { value, previous } = ctx.data.kpis.uploads;
  return (
    <Kpi
      id="kpi-uploads"
      title={ctx.t("widgets.kpi-uploads.title")}
      value={
        <AnimatedNumber
          value={value}
          format={(v) => formatNumber(v, ctx.locale)}
        />
      }
      pill={<TrendPill current={value} previous={previous} ctx={ctx} />}
      sub={ctx.t("kpi.compareSub", {
        value: formatNumber(previous, ctx.locale),
        when: ctx.t(`comparePoint.${ctx.period}`),
      })}
    />
  );
}

function KpiStorage({ ctx }: { ctx: WidgetContext }) {
  const { value, start_value } = ctx.data.kpis.storage;
  const added = Math.max(0, value - start_value);
  return (
    <Kpi
      id="kpi-storage"
      title={ctx.t("widgets.kpi-storage.title")}
      value={<AnimatedNumber value={value} format={(v) => formatBytes(v)} />}
      pill={<Pill tone="neutral">+ {formatBytes(added)}</Pill>}
      sub={ctx.t("kpi.startSub", {
        value: formatBytes(start_value),
        when: ctx.t(`startOf.${ctx.period}`),
      })}
    />
  );
}

function KpiRequests({ ctx }: { ctx: WidgetContext }) {
  const { pending, received, previous_received } =
    ctx.data.kpis.access_requests;
  return (
    <Kpi
      id="kpi-requests"
      title={ctx.t("widgets.kpi-requests.title")}
      value={
        <AnimatedNumber
          value={pending}
          format={(v) => formatNumber(v, ctx.locale)}
        />
      }
      pill={
        <Pill tone={received > 0 ? "bad" : "neutral"}>
          {ctx.t("kpi.received", { count: received })}
        </Pill>
      }
      sub={ctx.t("kpi.receivedSub", {
        count: previous_received,
        when: ctx.t(`comparePoint.${ctx.period}`),
      })}
    />
  );
}

function QuickAccess({ ctx }: { ctx: WidgetContext }) {
  const c = ctx.data.counts;
  const tiles: { to: string; label: string; value: number; icon: ReactNode }[] =
    [
      {
        to: "/documents",
        label: ctx.t("myDocuments"),
        value: c.my_documents,
        icon: WIDGET_ICONS["kpi-documents"],
      },
      {
        to: "/folders",
        label: ctx.t("folders"),
        value: c.folders,
        icon: (
          <Svg>
            <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          </Svg>
        ),
      },
      {
        to: "/favorites",
        label: ctx.t("favorites"),
        value: c.favorites,
        icon: WIDGET_ICONS["quick-access"],
      },
      {
        to: "/shares",
        label: ctx.t("sharedWithMe"),
        value: c.shared_with_me,
        icon: (
          <Svg>
            <circle cx="18" cy="5" r="2.5" />
            <circle cx="6" cy="12" r="2.5" />
            <circle cx="18" cy="19" r="2.5" />
            <path d="m8.2 10.8 7.6-4.5M8.2 13.2l7.6 4.5" />
          </Svg>
        ),
      },
      {
        to: "/notifications",
        label: ctx.t("unreadNotifications"),
        value: c.unread_notifications,
        icon: (
          <Svg>
            <path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9M10 20a2 2 0 0 0 4 0" />
          </Svg>
        ),
      },
      {
        to: "/documents?trash=1",
        label: ctx.t("trash"),
        value: c.trash,
        icon: (
          <Svg>
            <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
          </Svg>
        ),
      },
    ];
  return (
    <div className="@container">
      <nav
        aria-label={ctx.t("widgets.quick-access.title")}
        className="grid grid-cols-2 gap-3 @lg:grid-cols-3 @5xl:grid-cols-6"
      >
        {tiles.map((tile) => (
          <Link
            key={tile.to}
            to={tile.to}
            className="flex min-w-0 items-center gap-3 rounded-xl border border-gray-200 bg-white px-3.5 py-3 transition hover:border-brand-300 dark:border-gray-800 dark:bg-white/[0.03]"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-500 dark:bg-brand-500/10 [&_svg]:size-5">
              {tile.icon}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-lg font-bold text-gray-800 tabular-nums dark:text-white/90">
                <AnimatedNumber
                  value={tile.value}
                  format={(v) => formatNumber(v, ctx.locale)}
                />
              </span>
              <span className="truncate text-xs text-gray-500 dark:text-gray-400">
                {tile.label}
              </span>
            </span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

function UploadsWidget({ ctx }: { ctx: WidgetContext }) {
  const { data, period, locale, t } = ctx;
  const series = data.uploads_series;
  const labels = axisLabels(
    period,
    data.period.current.start,
    series.previous.length,
    locale,
    data.period.unit,
  );
  const previousLabels = series.previous.map((_, index) =>
    previousBucketLabel(
      period,
      data.period.previous.start,
      index,
      locale,
      data.period.unit,
    ),
  );
  const currentRange = rangeLabel(
    period,
    data.period.current.start,
    data.period.current.end,
    locale,
  );
  const previousRange = rangeLabel(
    period,
    data.period.previous.start,
    data.period.previous.end,
    locale,
  );
  const { value, previous } = data.kpis.uploads;

  return (
    <WidgetCard
      title={t("widgets.uploads-chart.title")}
      subtitle={t("uploads.subtitle")}
    >
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="flex flex-col gap-2">
          <p className="text-4xl font-bold tracking-tight text-gray-800 tabular-nums dark:text-white/90">
            <AnimatedNumber
              value={value}
              format={(v) => formatNumber(v, locale)}
            />{" "}
            <span className="text-base font-medium text-gray-500 dark:text-gray-400">
              {t("uploads.unit", { count: value })}
            </span>
          </p>
          <p className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
            <TrendPill current={value} previous={previous} ctx={ctx} />
            {t("kpi.compareSub", {
              value: formatNumber(previous, locale),
              when: t(`comparePoint.${period}`),
            })}
          </p>
        </div>
        <ul className="flex flex-col gap-1.5 text-xs text-gray-600 dark:text-gray-400">
          <li className="flex items-center gap-2">
            <span className="h-[3px] w-4 rounded-full bg-brand-500" />
            <strong className="font-semibold text-gray-800 dark:text-white/90">
              {t(`periods.${period}`)}
            </strong>
            {currentRange}
          </li>
          <li className="flex items-center gap-2">
            <span className="w-4 border-t-2 border-dashed border-gray-400" />
            <strong className="font-semibold text-gray-800 dark:text-white/90">
              {t(`previousNames.${period}`)}
            </strong>
            {previousRange}
          </li>
        </ul>
      </div>
      <div className="-mx-2 -mb-2 min-h-[260px]">
        <Suspense fallback={<PageLoader className="min-h-[260px]" />}>
          <UploadsChart
            labels={labels}
            previousLabels={previousLabels}
            current={series.current}
            previous={series.previous}
            currentName={t(`periods.${period}`)}
            previousName={t(`previousNames.${period}`)}
          />
        </Suspense>
      </div>
    </WidgetCard>
  );
}

/** Jours de la semaine courts, du lundi au dimanche, dans la langue choisie. */
function weekdayNames(locale: string): string[] {
  const monday = new Date(2024, 0, 1); // un lundi
  return Array.from({ length: 7 }, (_, index) =>
    new Intl.DateTimeFormat(locale, { weekday: "short" })
      .format(new Date(monday.getFullYear(), 0, 1 + index))
      .replace(/\.$/, ""),
  );
}

function WeekdayWidget({ ctx }: { ctx: WidgetContext }) {
  const { days, window_days } = ctx.data.weekday_activity;
  const names = weekdayNames(ctx.locale);
  const max = Math.max(...days);
  const top = days.indexOf(max);
  return (
    <WidgetCard
      title={ctx.t("widgets.weekday.title")}
      subtitle={ctx.t("weekday.subtitle", { days: window_days })}
    >
      <div className="flex flex-1 flex-col">
        <WeekdayBars
          labels={names}
          values={days}
          ariaLabel={
            max > 0
              ? ctx.t("weekday.aria", { day: names[top], count: max })
              : ctx.t("weekday.empty")
          }
        />
      </div>
    </WidgetCard>
  );
}

function ClassificationWidget({ ctx }: { ctx: WidgetContext }) {
  const { total, classified, target } = ctx.data.classification;
  const percent = total ? Math.round((classified / total) * 100) : 0;
  const missing = total - classified;
  return (
    <WidgetCard
      title={ctx.t("widgets.classification.title")}
      subtitle={ctx.t("classification.subtitle")}
    >
      <div className="mt-auto flex flex-col items-center gap-3">
        <Gauge
          percent={percent}
          target={target}
          ariaLabel={ctx.t("classification.aria", { percent, target })}
        >
          <span className="text-3xl font-bold text-gray-800 tabular-nums dark:text-white/90">
            <AnimatedNumber value={percent} format={(v) => `${v} %`} />
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {ctx.t("classification.target", { target })}
          </span>
        </Gauge>
        <p className="rounded-lg border border-gray-200 px-3 py-1.5 text-center text-xs font-medium text-gray-700 dark:border-gray-800 dark:text-gray-300">
          {percent >= target
            ? ctx.t("classification.reached")
            : ctx.t("classification.missing", { count: missing })}
        </p>
      </div>
    </WidgetCard>
  );
}

const CONFIDENTIALITY_COLORS: Record<string, string> = {
  public: "bg-sky-500",
  internal: "bg-brand-500",
  confidential: "bg-red-500",
};
const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-500",
  draft: "bg-amber-500",
  archived: "bg-gray-400",
};

function Breakdown({
  ctx,
  field,
  counts,
  colors,
}: {
  ctx: WidgetContext;
  field: "status" | "confidentiality";
  counts: Record<string, number>;
  colors: Record<string, string>;
}) {
  const keys = Object.keys(colors);
  const total = keys.reduce((sum, key) => sum + Number(counts[key] ?? 0), 0);
  return (
    <div className="my-auto flex flex-col gap-4">
      <SegmentBar
        segments={keys.map((key) => ({
          key,
          value: Number(counts[key] ?? 0),
          className: colors[key],
        }))}
      />
      <ul className="flex flex-col gap-2.5">
        {keys.map((key) => {
          const value = Number(counts[key] ?? 0);
          const share = total ? Math.round((value / total) * 100) : 0;
          return (
            <li
              key={key}
              className="flex items-center justify-between gap-3 text-sm"
            >
              <span className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                <span className={cn("size-2.5 rounded-full", colors[key])} />
                {ctx.tGed(`values.${field}.${key}`)}
              </span>
              <span className="flex items-center gap-2">
                <span className="text-xs text-gray-500 tabular-nums dark:text-gray-400">
                  {share} %
                </span>
                <strong className="min-w-10 text-end font-semibold text-gray-800 tabular-nums dark:text-white/90">
                  <AnimatedNumber
                    value={value}
                    format={(v) => formatNumber(v, ctx.locale)}
                  />
                </strong>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ConfidentialityWidget({ ctx }: { ctx: WidgetContext }) {
  return (
    <WidgetCard
      title={ctx.t("widgets.confidentiality.title")}
      subtitle={ctx.t("documentsTotal", { count: ctx.data.counts.documents })}
    >
      <Breakdown
        ctx={ctx}
        field="confidentiality"
        counts={ctx.data.counts.by_confidentiality as Record<string, number>}
        colors={CONFIDENTIALITY_COLORS}
      />
    </WidgetCard>
  );
}

function StatusWidget({ ctx }: { ctx: WidgetContext }) {
  return (
    <WidgetCard
      title={ctx.t("widgets.status.title")}
      subtitle={ctx.t("documentsTotal", { count: ctx.data.counts.documents })}
    >
      <Breakdown
        ctx={ctx}
        field="status"
        counts={ctx.data.counts.by_status as Record<string, number>}
        colors={STATUS_COLORS}
      />
    </WidgetCard>
  );
}

const thClass =
  "px-5 py-2.5 text-[11px] font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400";
const numClass = "!px-3";
const tdClass = "px-5 py-3 border-t border-gray-100 dark:border-gray-800";

function TopDocumentsWidget({ ctx }: { ctx: WidgetContext }) {
  const rows = ctx.data.top_documents;
  return (
    <WidgetCard
      padded={false}
      title={ctx.t("widgets.top-documents.title")}
      subtitle={`${ctx.t(`periods.${ctx.period}`)} · ${rangeLabel(ctx.period, ctx.data.period.current.start, ctx.data.period.current.end, ctx.locale)}`}
    >
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] table-fixed">
            <thead>
              <tr>
                <th className={cn(thClass, "w-[20%] text-start")}>
                  {ctx.tGed("fields.reference")}
                </th>
                <th className={cn(thClass, "w-[38%] text-start")}>
                  {ctx.tGed("fields.title")}
                </th>
                <th className={cn(thClass, numClass, "w-[16%] text-end")}>
                  {ctx.t("top.views")}
                </th>
                <th className={cn(thClass, numClass, "w-[13%] text-end")}>
                  {ctx.t("top.downloads")}
                </th>
                <th className={cn(thClass, "w-[13%] text-end")}>
                  {ctx.t("top.favorites")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td
                    className={cn(
                      tdClass,
                      "font-mono text-xs text-gray-500 dark:text-gray-400",
                    )}
                  >
                    {row.reference}
                  </td>
                  <td className={cn(tdClass, "truncate text-sm")}>
                    <Link
                      to={`/documents/${row.id}`}
                      className="font-medium text-gray-800 hover:text-brand-600 dark:text-white/90"
                    >
                      {row.title}
                    </Link>
                  </td>
                  <td
                    className={cn(
                      tdClass,
                      numClass,
                      "text-end text-sm text-gray-700 tabular-nums dark:text-gray-300",
                    )}
                  >
                    {row.views}
                  </td>
                  <td
                    className={cn(
                      tdClass,
                      numClass,
                      "text-end text-sm text-gray-700 tabular-nums dark:text-gray-300",
                    )}
                  >
                    {row.downloads}
                  </td>
                  <td
                    className={cn(
                      tdClass,
                      "text-end text-sm text-gray-700 tabular-nums dark:text-gray-300",
                    )}
                  >
                    <span className="inline-flex items-center gap-1">
                      <svg
                        viewBox="0 0 24 24"
                        className="size-3.5 fill-amber-400"
                        aria-hidden="true"
                      >
                        <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
                      </svg>
                      {row.favorites}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="px-5 pb-5">
          <EmptyState>{ctx.t("top.empty")}</EmptyState>
        </div>
      )}
    </WidgetCard>
  );
}

function initials(name: string | undefined) {
  if (!name) return "·";
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

const AVATAR_TONES = [
  "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
  "bg-green-50 text-green-700 dark:bg-green-500/15 dark:text-green-300",
  "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
];

function RecentActivityWidget({ ctx }: { ctx: WidgetContext }) {
  const logs = ctx.data.recent_activity.slice(0, 6);
  return (
    <WidgetCard
      title={ctx.t("widgets.recent-activity.title")}
      action={<SeeAll to="/activity" label={ctx.t("journal")} />}
    >
      {logs.length ? (
        <ul className="flex flex-col gap-4">
          {logs.map((log) => (
            <li key={log.id} className="flex items-start gap-3">
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                  AVATAR_TONES[(log.user?.id ?? 0) % AVATAR_TONES.length],
                )}
              >
                {initials(log.user?.name)}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm text-gray-700 dark:text-gray-300">
                  <strong className="font-semibold text-gray-800 dark:text-white/90">
                    {log.user?.name ?? ctx.t("system")}
                  </strong>{" "}
                  {ctx.tGed(
                    `activityActions.${log.action.replace(/\./g, "_")}`,
                    {
                      defaultValue: log.action,
                    },
                  )}
                  {log.description ? (
                    <>
                      {" · "}
                      <span className="font-medium text-gray-800 dark:text-white/90">
                        {log.description}
                      </span>
                    </>
                  ) : null}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {formatDateTime(log.created_at)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState>{ctx.tGed("empty")}</EmptyState>
      )}
    </WidgetCard>
  );
}

function RecentDocumentsWidget({ ctx }: { ctx: WidgetContext }) {
  const rows = ctx.data.recent_documents;
  return (
    <WidgetCard
      padded={false}
      title={ctx.t("widgets.recent-documents.title")}
      action={<SeeAll to="/documents" label={ctx.t("allDocuments")} />}
    >
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] table-fixed">
            <thead>
              <tr>
                <th className={cn(thClass, "w-[48%] text-start")}>
                  {ctx.t("document")}
                </th>
                <th className={cn(thClass, "w-[18%] text-start")}>
                  {ctx.tGed("fields.confidentiality")}
                </th>
                <th className={cn(thClass, "w-[14%] text-start")}>
                  {ctx.tGed("fields.status")}
                </th>
                <th className={cn(thClass, "w-[20%] text-end")}>
                  {ctx.tGed("fields.updated_at")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((document) => (
                <tr key={document.id}>
                  <td className={tdClass}>
                    <Link
                      to={`/documents/${document.id}`}
                      className="flex min-w-0 flex-col"
                    >
                      <span className="truncate text-sm font-medium text-gray-800 hover:text-brand-600 dark:text-white/90">
                        {document.title}
                      </span>
                      <span className="font-mono text-xs text-gray-500 dark:text-gray-400">
                        {document.reference}
                      </span>
                    </Link>
                  </td>
                  <td className={tdClass}>
                    <ValueBadge
                      field="confidentiality"
                      value={document.confidentiality}
                    />
                  </td>
                  <td className={tdClass}>
                    <ValueBadge field="status" value={document.status} />
                  </td>
                  <td
                    className={cn(
                      tdClass,
                      "text-end text-xs text-gray-500 dark:text-gray-400",
                    )}
                  >
                    {formatDateTime(document.updated_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="px-5 pb-5">
          <EmptyState>{ctx.tGed("empty")}</EmptyState>
        </div>
      )}
    </WidgetCard>
  );
}

function DownloadsWidget({ ctx }: { ctx: WidgetContext }) {
  const { data, period, locale, t } = ctx;
  const { value, previous, users } = data.kpis.downloads;
  const labels = axisLabels(
    period,
    data.period.current.start,
    data.downloads_series.length,
    locale,
    data.period.unit,
  );
  const average = users ? value / users : 0;
  return (
    <WidgetCard
      title={t("widgets.downloads.title")}
      subtitle={t("downloads.subtitle")}
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline gap-2">
          <p className="text-3xl font-bold tracking-tight text-gray-800 tabular-nums dark:text-white/90">
            <AnimatedNumber
              value={value}
              format={(v) => formatNumber(v, locale)}
            />
          </p>
          <TrendPill current={value} previous={previous} ctx={ctx} />
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {t("kpi.compareSub", {
              value: formatNumber(previous, locale),
              when: t(`comparePoint.${period}`),
            })}
          </span>
        </div>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          {users
            ? t("downloads.users", {
                count: users,
                average: new Intl.NumberFormat(locale, {
                  maximumFractionDigits: 1,
                }).format(average),
              })
            : t("downloads.empty")}
        </p>
      </div>
      <MiniBars
        values={data.downloads_series}
        labels={labels}
        ariaLabel={t("downloads.aria", { period: t(`periods.${period}`) })}
      />
      {data.top_downloads.length > 0 && (
        <div className="mt-auto flex flex-col gap-2 border-t border-gray-100 pt-3 dark:border-gray-800">
          <p className="text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">
            {t("downloads.top")}
          </p>
          <ul className="flex flex-col gap-2">
            {data.top_downloads.map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <Link
                  to={`/documents/${row.id}`}
                  className="truncate text-gray-700 hover:text-brand-600 dark:text-gray-300"
                >
                  {row.title}
                </Link>
                <strong className="font-semibold text-gray-800 tabular-nums dark:text-white/90">
                  {row.total}
                </strong>
              </li>
            ))}
          </ul>
        </div>
      )}
    </WidgetCard>
  );
}

export function renderWidgetContent(
  id: WidgetId,
  ctx: WidgetContext,
): ReactNode {
  switch (id) {
    case "kpi-documents":
      return <KpiDocuments ctx={ctx} />;
    case "kpi-uploads":
      return <KpiUploads ctx={ctx} />;
    case "kpi-storage":
      return <KpiStorage ctx={ctx} />;
    case "kpi-requests":
      return <KpiRequests ctx={ctx} />;
    case "quick-access":
      return <QuickAccess ctx={ctx} />;
    case "uploads-chart":
      return <UploadsWidget ctx={ctx} />;
    case "weekday":
      return <WeekdayWidget ctx={ctx} />;
    case "classification":
      return <ClassificationWidget ctx={ctx} />;
    case "confidentiality":
      return <ConfidentialityWidget ctx={ctx} />;
    case "status":
      return <StatusWidget ctx={ctx} />;
    case "top-documents":
      return <TopDocumentsWidget ctx={ctx} />;
    case "recent-activity":
      return <RecentActivityWidget ctx={ctx} />;
    case "recent-documents":
      return <RecentDocumentsWidget ctx={ctx} />;
    case "downloads":
      return <DownloadsWidget ctx={ctx} />;
  }
}
