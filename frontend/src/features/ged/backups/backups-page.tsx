/**
 * Administration › Sauvegardes (administrateur).
 * Données : GET /api/backups ; « Sauvegarder maintenant » : POST /api/backups/run
 * (la sauvegarde démarre dans la minute, lancée par le planificateur Laravel) ;
 * téléchargement d'une archive : GET /api/backups/download.
 */
import { PageMeta } from "@/components/shared/page-meta";
import { Button } from "@/components/ui/button";
import type {
  BackupDestinationInfo,
  BackupDestinationStatus,
  BackupOverviewData,
} from "@/features/ged/api/types";
import { AlertMessage, EmptyState } from "@/features/ged/components/ged-ui";
import { formatBytes, formatDateTime } from "@/features/ged/utils/format";
import { useLocale, useTranslations } from "@/i18n";
import { api, buildUrl, errorMessage } from "@/services/api-client";
import { cn } from "@/utils";
import { useCallback, useEffect, useState, type ReactNode } from "react";

function Icon({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-5 shrink-0", className)}
    >
      {children}
    </svg>
  );
}

const ICONS = {
  server: (
    <Icon>
      <rect x="3" y="4" width="18" height="7" rx="2" />
      <rect x="3" y="13" width="18" height="7" rx="2" />
      <path d="M7 7.5h.01M7 16.5h.01" />
    </Icon>
  ),
  cloud: (
    <Icon>
      <path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9a4 4 0 0 1 0 9z" />
    </Icon>
  ),
  play: (
    <Icon className="size-4">
      <path d="M12 4v10M7 9l5 5 5-5" />
      <path d="M4 18h16" />
    </Icon>
  ),
  download: (
    <Icon className="size-4">
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </Icon>
  ),
  check: (
    <Icon className="size-4">
      <path d="m5 12 5 5L20 7" />
    </Icon>
  ),
  alert: (
    <Icon className="size-4">
      <path d="M12 9v4M12 17h.01" />
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
    </Icon>
  ),
  x: (
    <Icon className="size-4">
      <path d="M6 6l12 12M18 6 6 18" />
    </Icon>
  ),
  clock: (
    <Icon className="size-4">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Icon>
  ),
};

const STATUS_STYLE: Record<BackupDestinationStatus, string> = {
  ok: "bg-green-50 text-green-700 dark:bg-green-500/15 dark:text-green-400",
  empty: "bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-gray-300",
  too_old:
    "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  too_big:
    "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  unreachable: "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-400",
  not_configured:
    "bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-gray-300",
};

const HISTORY_TONE: Record<string, string> = {
  "backup.succeeded":
    "bg-green-50 text-green-600 dark:bg-green-500/15 dark:text-green-400",
  "backup.failed":
    "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400",
  "backup.cleanup_failed":
    "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400",
  "backup.unhealthy":
    "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
};

function Card({
  title,
  action,
  children,
  className,
  flush = false,
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Contenu bord à bord (tableau) : seul le titre garde la marge */
  flush?: boolean;
}) {
  return (
    <section
      className={cn(
        "flex min-w-0 flex-col gap-4 rounded-2xl border border-gray-200 bg-white shadow-theme-xs dark:border-gray-800 dark:bg-white/[0.03]",
        flush ? "pt-5 md:pt-6" : "p-5 md:p-6",
        className,
      )}
    >
      <div
        className={cn(
          "flex items-start justify-between gap-3",
          flush && "px-5 md:px-6",
        )}
      >
        <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-gray-100 pt-3 text-sm dark:border-gray-800">
      <dt className="text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="text-end font-medium text-gray-800 dark:text-white/90">
        {children}
      </dd>
    </div>
  );
}

export default function BackupsPage() {
  const t = useTranslations("ged.backups");
  const tGed = useTranslations("ged");
  const locale = useLocale();
  const [data, setData] = useState<BackupOverviewData | null>(null);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const [showGoogleHelp, setShowGoogleHelp] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api<BackupOverviewData>("/backups"));
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    // Chargement initial : l'état est mis à jour dans la promesse
    void load();
  }, [load]);

  // Suivi automatique tant qu'une sauvegarde est demandée ou en cours
  const busy = Boolean(data?.requested || data?.running);
  useEffect(() => {
    if (!busy) return;
    const timer = window.setInterval(() => void load(), 5000);
    return () => window.clearInterval(timer);
  }, [busy, load]);

  const runNow = async () => {
    setStarting(true);
    try {
      setData(
        await api<BackupOverviewData>("/backups/run", { method: "POST" }),
      );
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setStarting(false);
    }
  };

  const download = (disk: string, path: string) => {
    const link = document.createElement("a");
    link.href = buildUrl("/backups/download", { disk, path });
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const time = (value: string) =>
    new Date(value).toLocaleTimeString(locale, {
      hour: "2-digit",
      minute: "2-digit",
    });
  const duration = (start: string, end: string) => {
    const seconds = Math.max(
      1,
      Math.round((new Date(end).getTime() - new Date(start).getTime()) / 1000),
    );
    return seconds < 60
      ? t("seconds", { count: seconds })
      : t("minutes", { count: Math.round(seconds / 60) });
  };

  const archives = (data?.destinations ?? [])
    .flatMap((destination) =>
      destination.backups.map((backup) => ({ ...backup, destination })),
    )
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 40);

  const settings = data?.settings;

  return (
    <>
      <PageMeta title={t("title")} description={t("description")} />
      <div className="flex flex-col gap-5">
        <header className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-tight text-gray-800 dark:text-white/90">
              {t("title")}
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {settings
                ? t("subtitle", {
                    time: settings.time,
                    google: settings.google_configured ? "yes" : "no",
                  })
                : t("description")}
            </p>
          </div>
          <Button
            type="button"
            onClick={() => void runNow()}
            disabled={!data || busy || starting}
            className="shrink-0"
          >
            {ICONS.play}
            {busy ? t("inProgress") : t("runNow")}
          </Button>
        </header>

        <AlertMessage>{error}</AlertMessage>

        {!data && !error ? (
          <EmptyState>{tGed("loading")}</EmptyState>
        ) : data ? (
          <>
            <StatusBanner
              data={data}
              t={t}
              time={time}
              duration={duration}
              locale={locale}
            />

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {data.destinations.map((destination) => (
                <DestinationCard
                  key={destination.disk}
                  destination={destination}
                  maxBytes={data.settings.max_storage_bytes}
                  t={t}
                  locale={locale}
                  showHelp={showGoogleHelp}
                  onToggleHelp={() => setShowGoogleHelp((value) => !value)}
                />
              ))}
            </div>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
              <Card
                title={t("archives.title")}
                className="xl:col-span-2"
                flush
              >
                {archives.length ? (
                  <div className="relative overflow-x-auto">
                    <table className="w-full min-w-[520px]">
                      <thead>
                        <tr className="text-start text-[11px] font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">
                          <th className="px-5 py-2.5 text-start md:px-6">
                            {t("archives.date")}
                          </th>
                          <th className="px-3 py-2.5 text-start">
                            {t("archives.destination")}
                          </th>
                          <th className="px-3 py-2.5 text-end">
                            {t("archives.size")}
                          </th>
                          <th className="px-5 py-2.5 text-end md:px-6">
                            <span className="sr-only">
                              {t("archives.download")}
                            </span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {archives.map((archive) => (
                          <tr
                            key={`${archive.destination.disk}:${archive.path}`}
                            className="border-t border-gray-100 dark:border-gray-800"
                          >
                            <td className="px-5 py-3 md:px-6">
                              <span className="block text-sm font-medium text-gray-800 dark:text-white/90">
                                {formatDateTime(archive.date, locale)}
                              </span>
                              <span className="font-mono text-xs text-gray-500 dark:text-gray-400">
                                {archive.name}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-sm text-gray-600 dark:text-gray-300">
                              <span className="inline-flex items-center gap-2">
                                <span className="text-brand-500 [&_svg]:size-4">
                                  {archive.destination.disk === "google"
                                    ? ICONS.cloud
                                    : ICONS.server}
                                </span>
                                {archive.destination.label}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-end text-sm text-gray-700 tabular-nums dark:text-gray-300">
                              {formatBytes(archive.size)}
                            </td>
                            <td className="px-5 py-3 text-end md:px-6">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  download(
                                    archive.destination.disk,
                                    archive.path,
                                  )
                                }
                                aria-label={t("archives.downloadOne", {
                                  name: archive.name,
                                  where: archive.destination.label,
                                })}
                              >
                                {ICONS.download}
                                <span className="hidden sm:inline">
                                  {t("archives.download")}
                                </span>
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="px-5 pb-5 md:px-6">
                    <EmptyState>{t("archives.empty")}</EmptyState>
                  </div>
                )}
                <p className="border-t border-gray-100 px-5 py-3 text-xs text-gray-500 md:px-6 dark:border-gray-800 dark:text-gray-400">
                  {t("archives.warning")}
                </p>
              </Card>

              <Card title={t("settings.title")}>
                <dl className="flex flex-col gap-3">
                  <Row label={t("settings.schedule")}>
                    {t("settings.daily", { time: data.settings.time })}
                  </Row>
                  <Row label={t("settings.contents")}>
                    {t("settings.contentsValue")}
                  </Row>
                  <Row label={t("settings.destinations")}>
                    {data.settings.google_configured
                      ? t("settings.bothDestinations")
                      : t("settings.localOnly")}
                  </Row>
                  <Row label={t("settings.password")}>
                    {data.settings.encrypted
                      ? t("settings.passwordYes")
                      : t("settings.passwordNo")}
                  </Row>
                  <Row label={t("settings.retention")}>
                    <span className="block font-normal text-gray-600 dark:text-gray-300">
                      {t("settings.retentionValue", {
                        all: data.settings.retention.all_days,
                        daily: data.settings.retention.daily_days,
                        weekly: data.settings.retention.weekly_weeks,
                        monthly: data.settings.retention.monthly_months,
                      })}
                    </span>
                  </Row>
                </dl>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {t("settings.note")}
                </p>
              </Card>
            </div>

            <Card title={t("history.title")}>
              {data.history.length ? (
                <ul className="flex flex-col gap-3">
                  {data.history.map((entry) => (
                    <li key={entry.id} className="flex items-start gap-3">
                      <span
                        className={cn(
                          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
                          HISTORY_TONE[entry.action] ??
                            "bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-300",
                        )}
                      >
                        {entry.action === "backup.succeeded"
                          ? ICONS.check
                          : entry.action === "backup.failed" ||
                              entry.action === "backup.cleanup_failed"
                            ? ICONS.x
                            : entry.action === "backup.unhealthy"
                              ? ICONS.alert
                              : entry.action === "backup.downloaded"
                                ? ICONS.download
                                : ICONS.clock}
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-sm [overflow-wrap:anywhere] text-gray-700 dark:text-gray-300">
                          <strong className="font-semibold text-gray-800 dark:text-white/90">
                            {tGed(
                              `activityActions.${entry.action.replace(/\./g, "_")}`,
                              { defaultValue: entry.action },
                            )}
                          </strong>
                          {entry.description ? ` · ${entry.description}` : ""}
                          {typeof entry.properties?.size === "number"
                            ? ` · ${formatBytes(entry.properties.size)}`
                            : ""}
                        </span>
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {formatDateTime(entry.created_at, locale)} ·{" "}
                          {entry.user?.name ?? t("history.system")}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState>{t("history.empty")}</EmptyState>
              )}
            </Card>
          </>
        ) : null}
      </div>
    </>
  );
}

type Translate = (
  key: string,
  values?: Record<string, string | number | Date>,
) => string;

function StatusBanner({
  data,
  t,
  time,
  duration,
  locale,
}: {
  data: BackupOverviewData;
  t: Translate;
  time: (value: string) => string;
  duration: (start: string, end: string) => string;
  locale: string;
}) {
  const box = (
    tone: "info" | "success" | "warning" | "error",
    icon: ReactNode,
    children: ReactNode,
  ) => (
    <div
      role="status"
      className={cn(
        "flex items-start gap-3 rounded-xl border px-4 py-3 text-sm",
        tone === "info" &&
          "border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300",
        tone === "success" &&
          "border-green-200 bg-green-50 text-green-800 dark:border-green-500/30 dark:bg-green-500/10 dark:text-green-300",
        tone === "warning" &&
          "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
        tone === "error" &&
          "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300",
      )}
    >
      <span className="mt-0.5">{icon}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );

  if (data.running) {
    return box(
      "info",
      <span className="block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />,
      <p>
        {t("banner.running", {
          time: time(data.running.started_at),
          who: data.running.user ?? t(`trigger.${data.running.trigger}`),
        })}
      </p>,
    );
  }
  if (data.requested) {
    return data.requested.scheduler_late
      ? box(
          "warning",
          ICONS.alert,
          <>
            <p className="font-semibold">{t("banner.lateTitle")}</p>
            <p className="mt-1">{t("banner.lateText")}</p>
          </>,
        )
      : box(
          "info",
          ICONS.clock,
          <p>
            {t("banner.requested", {
              time: time(data.requested.at),
              who: data.requested.user ?? "—",
            })}
          </p>,
        );
  }
  const last = data.last;
  if (!last) return box("info", ICONS.clock, <p>{t("banner.never")}</p>);

  const when = formatDateTime(last.finished_at, locale);
  const how = last.user
    ? t("banner.byUser", { user: last.user })
    : t(`trigger.${last.trigger}`);
  if (last.status === "success") {
    return box(
      "success",
      ICONS.check,
      <p>
        {t("banner.success", {
          when,
          how,
          duration: duration(last.started_at, last.finished_at),
        })}
      </p>,
    );
  }
  return box(
    last.status === "partial" ? "warning" : "error",
    last.status === "partial" ? ICONS.alert : ICONS.x,
    <>
      <p className="font-semibold">
        {last.status === "partial"
          ? t("banner.partial", { when, failed: last.failed_labels.join(", ") })
          : t("banner.failed", { when })}
      </p>
      {last.message && <p className="mt-1 break-words">{last.message}</p>}
    </>,
  );
}

function DestinationCard({
  destination,
  maxBytes,
  t,
  locale,
  showHelp,
  onToggleHelp,
}: {
  destination: BackupDestinationInfo;
  maxBytes: number;
  t: Translate;
  locale: string;
  showHelp: boolean;
  onToggleHelp: () => void;
}) {
  const isGoogle = destination.disk === "google";
  const usage = maxBytes
    ? Math.min(100, (destination.used_bytes / maxBytes) * 100)
    : 0;
  return (
    <Card
      title={
        <span className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10">
            {isGoogle ? ICONS.cloud : ICONS.server}
          </span>
          {destination.label}
        </span>
      }
      action={
        <span
          className={cn(
            "rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
            STATUS_STYLE[destination.status],
          )}
        >
          {t(`status.${destination.status}`)}
        </span>
      }
    >
      {destination.status === "not_configured" ? (
        <div className="flex flex-col gap-3 text-sm text-gray-600 dark:text-gray-300">
          <p>{t("google.notConfigured")}</p>
          <button
            type="button"
            onClick={onToggleHelp}
            aria-expanded={showHelp}
            className="self-start text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400"
          >
            {showHelp ? t("google.hideHelp") : t("google.showHelp")}
          </button>
          {showHelp && (
            <ol className="list-decimal space-y-1.5 ps-5 text-sm [overflow-wrap:anywhere]">
              {(
                ["step1", "step2", "step3", "step4", "step5", "step6"] as const
              ).map((step) => (
                <li key={step}>{t(`google.${step}`)}</li>
              ))}
            </ol>
          )}
        </div>
      ) : (
        <>
          <dl className="flex flex-col gap-3">
            <Row label={t("destination.newest")}>
              {destination.newest
                ? `${formatDateTime(destination.newest.date, locale)} · ${formatBytes(destination.newest.size)}`
                : "—"}
            </Row>
            <Row label={t("destination.count")}>{destination.count}</Row>
            <Row label={t("destination.used")}>
              {formatBytes(destination.used_bytes)} / {formatBytes(maxBytes)}
            </Row>
          </dl>
          <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-white/[0.06]">
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-500",
                usage > 90 ? "bg-amber-500" : "bg-brand-500",
              )}
              style={{
                width: `${Math.max(destination.used_bytes ? 2 : 0, usage)}%`,
              }}
            />
          </div>
          {destination.status !== "ok" && (
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {t(`statusHelp.${destination.status}`)}
              {destination.error ? (
                <span className="font-mono mt-1 block text-xs break-words text-red-600 dark:text-red-400">
                  {destination.error}
                </span>
              ) : null}
            </p>
          )}
        </>
      )}
    </Card>
  );
}
