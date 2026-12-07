/**
 * Tableau de bord GED (remplace le tableau de bord e-commerce du template sur « / »).
 * Données : GET /api/dashboard (statistiques filtrées selon les droits de l'utilisateur).
 * Réutilise la carte d'indicateur (MetricCard) et ApexCharts du template.
 */
import { PageMeta } from "@/components/shared/page-meta";
import { useTheme } from "@/contexts";
import { useAuth } from "@/features/auth/use-auth";
import type { DashboardData } from "@/features/ged/api/types";
import {
  AlertMessage,
  EmptyState,
  SectionCard,
  ValueBadge,
} from "@/features/ged/components/ged-ui";
import { formatBytes, formatDateTime } from "@/features/ged/utils/format";
import { useLocale, useTranslations } from "@/i18n";
import {
  ClockIcon,
  DatabaseIcon,
  FileIcon,
  FolderIcon,
  ShareIcon,
  StarIcon,
} from "@/icons";
import MetricCard from "@/pages/main/dashboard/ecommerce/components/metrics/metric-card";
import { api, errorMessage } from "@/services/api-client";
import type { ApexOptions } from "apexcharts";
import { useEffect, useState } from "react";
import ReactApexChart from "react-apexcharts";
import { Link } from "react-router";

export default function GedDashboardPage() {
  const t = useTranslations("ged.dashboard");
  const tGed = useTranslations("ged");
  const locale = useLocale();
  const { theme } = useTheme();
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api<DashboardData>("/dashboard")
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err: unknown) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, []);

  const axisColor = theme === "dark" ? "#94A3B8" : "#364153";
  const months = data?.monthly_uploads ?? [];
  const barOptions: ApexOptions = {
    colors: ["#465FFF"],
    chart: {
      fontFamily: "Outfit, sans-serif",
      type: "bar",
      toolbar: { show: false },
    },
    plotOptions: {
      bar: {
        columnWidth: "40%",
        borderRadius: 6,
        borderRadiusApplication: "end",
      },
    },
    dataLabels: { enabled: false },
    xaxis: {
      categories: months.map((item) =>
        new Date(`${item.month}-01T00:00:00`).toLocaleDateString(locale, {
          month: "short",
        }),
      ),
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: { style: { colors: axisColor } },
    },
    yaxis: {
      labels: {
        style: { colors: [axisColor] },
        formatter: (value: number) => String(Math.round(value)),
      },
    },
    grid: { borderColor: theme === "dark" ? "#1E2640" : "#F3F4F6" },
    tooltip: { theme: theme === "dark" ? "dark" : "light" },
  };

  const byConfidentiality = (data?.counts.by_confidentiality ?? {}) as Record<
    string,
    number
  >;
  const confidentialityKeys = ["public", "internal", "confidential"].filter(
    (key) => Number(byConfidentiality[key] ?? 0) > 0,
  );
  const donutOptions: ApexOptions = {
    chart: { fontFamily: "Outfit, sans-serif", type: "donut" },
    labels: confidentialityKeys.map((key) =>
      tGed(`values.confidentiality.${key}`),
    ),
    colors: confidentialityKeys.map(
      (key) =>
        ({ public: "#0BA5EC", internal: "#465FFF", confidential: "#F04438" })[
          key
        ] ?? "#94A3B8",
    ),
    legend: { position: "bottom", labels: { colors: axisColor } },
    dataLabels: { enabled: false },
    stroke: { show: false },
  };

  const byStatus = (data?.counts.by_status ?? {}) as Record<string, number>;

  return (
    <>
      <PageMeta title={t("title")} description={t("description")} />
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-gray-800 dark:text-white/90">
          {t("welcome", { name: user?.name ?? "" })}
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t("description")}
        </p>
      </div>
      <AlertMessage>{error}</AlertMessage>

      {!data && !error ? (
        <EmptyState>{tGed("loading")}</EmptyState>
      ) : data ? (
        <div className="grid grid-cols-12 gap-4 md:gap-6">
          <div className="col-span-12 grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 xl:grid-cols-4">
            <MetricCard
              icon={<FileIcon />}
              title={t("documents")}
              value={data.counts.documents}
            />
            <MetricCard
              icon={<ShareIcon />}
              title={t("sharedWithMe")}
              value={data.counts.shared_with_me}
            />
            <MetricCard
              icon={<ClockIcon />}
              title={t("pendingRequests")}
              value={data.counts.pending_access_requests}
            />
            <MetricCard
              icon={<DatabaseIcon />}
              title={t("storage")}
              value={formatBytes(data.storage_bytes)}
            />
          </div>

          <div className="col-span-12 xl:col-span-8">
            <SectionCard
              title={t("monthlyUploads")}
              description={t("monthlyUploadsDescription")}
            >
              <div className="px-3 pt-3 pb-1">
                <ReactApexChart
                  options={barOptions}
                  series={[
                    {
                      name: t("documents"),
                      data: months.map((item) => item.total),
                    },
                  ]}
                  type="bar"
                  height={260}
                />
              </div>
            </SectionCard>
          </div>

          <div className="col-span-12 xl:col-span-4">
            <SectionCard title={t("byConfidentiality")}>
              <div className="p-4">
                {confidentialityKeys.length ? (
                  <ReactApexChart
                    options={donutOptions}
                    series={confidentialityKeys.map((key) =>
                      Number(byConfidentiality[key] ?? 0),
                    )}
                    type="donut"
                    height={250}
                  />
                ) : (
                  <EmptyState>{tGed("empty")}</EmptyState>
                )}
                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  {(["draft", "active", "archived"] as const).map((status) => (
                    <div
                      key={status}
                      className="rounded-xl bg-gray-50 p-3 dark:bg-white/[0.03]"
                    >
                      <p className="text-lg font-semibold text-gray-800 dark:text-white/90">
                        {Number(byStatus[status] ?? 0)}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {tGed(`values.status.${status}`)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </SectionCard>
          </div>

          <div className="col-span-12 grid grid-cols-2 gap-4 md:gap-6 xl:grid-cols-4">
            {[
              {
                to: "/documents",
                icon: <FileIcon className="size-5" />,
                label: t("myDocuments"),
                value: data.counts.my_documents,
              },
              {
                to: "/folders",
                icon: <FolderIcon className="size-5" />,
                label: t("folders"),
                value: data.counts.folders,
              },
              {
                to: "/favorites",
                icon: <StarIcon className="size-5" />,
                label: t("favorites"),
                value: data.counts.favorites,
              },
              {
                to: "/notifications",
                icon: <ClockIcon className="size-5" />,
                label: t("unreadNotifications"),
                value: data.counts.unread_notifications,
              },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 transition hover:border-brand-300 dark:border-gray-800 dark:bg-white/[0.03]"
              >
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10">
                  {item.icon}
                </span>
                <span>
                  <span className="block text-lg font-semibold text-gray-800 dark:text-white/90">
                    {item.value}
                  </span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    {item.label}
                  </span>
                </span>
              </Link>
            ))}
          </div>

          <div className="col-span-12 xl:col-span-7">
            <SectionCard
              title={t("recentDocuments")}
              actions={
                <Link
                  to="/documents"
                  className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
                >
                  {t("seeAll")}
                </Link>
              }
            >
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-100 dark:divide-gray-800">
                  <thead className="bg-gray-50 dark:bg-gray-900/40">
                    <tr>
                      {[
                        "reference",
                        "title",
                        "status",
                        "confidentiality",
                        "updated_at",
                      ].map((column) => (
                        <th
                          key={column}
                          className="px-5 py-3 text-start text-xs font-medium text-gray-500 uppercase dark:text-gray-400"
                        >
                          {tGed(`fields.${column}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {data.recent_documents.map((document) => (
                      <tr key={document.id}>
                        <td className="px-5 py-3 text-sm text-gray-500 dark:text-gray-400">
                          {document.reference}
                        </td>
                        <td className="px-5 py-3 text-sm">
                          <Link
                            to={`/documents/${document.id}`}
                            className="font-medium text-gray-800 hover:text-brand-600 dark:text-white/90"
                          >
                            {document.title}
                          </Link>
                        </td>
                        <td className="px-5 py-3">
                          <ValueBadge field="status" value={document.status} />
                        </td>
                        <td className="px-5 py-3">
                          <ValueBadge
                            field="confidentiality"
                            value={document.confidentiality}
                          />
                        </td>
                        <td className="px-5 py-3 text-sm text-gray-500 dark:text-gray-400">
                          {formatDateTime(document.updated_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {data.recent_documents.length === 0 && (
                  <EmptyState>{tGed("empty")}</EmptyState>
                )}
              </div>
            </SectionCard>
          </div>

          <div className="col-span-12 xl:col-span-5">
            <SectionCard
              title={t("recentActivity")}
              actions={
                <Link
                  to="/activity"
                  className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
                >
                  {t("seeAll")}
                </Link>
              }
            >
              <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                {data.recent_activity.map((log) => (
                  <li
                    key={log.id}
                    className="flex items-start justify-between gap-3 px-5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                        {tGed(
                          `activityActions.${log.action.replace(/\./g, "_")}`,
                          { defaultValue: log.action },
                        )}
                      </p>
                      <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                        {log.user?.name ?? t("system")}
                        {log.description ? ` · ${log.description}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-gray-400">
                      {formatDateTime(log.created_at)}
                    </span>
                  </li>
                ))}
                {data.recent_activity.length === 0 && (
                  <EmptyState>{tGed("empty")}</EmptyState>
                )}
              </ul>
            </SectionCard>
          </div>
        </div>
      ) : null}
    </>
  );
}
