/**
 * Petits composants d'interface communs aux pages GED, construits avec les
 * composants du template (Badge, Button) sans les modifier.
 */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useTranslations } from "@/i18n";
import { ChevronLeftIcon, ChevronRightIcon } from "@/icons";
import { asText } from "@/features/ged/utils/format";
import { cn } from "@/utils";
import type { ReactNode } from "react";

type BadgeColor =
  | "primary"
  | "success"
  | "error"
  | "warning"
  | "info"
  | "gray"
  | "light"
  | "dark";

const VALUE_COLORS: Record<string, BadgeColor> = {
  // statut du document
  draft: "warning",
  active: "success",
  archived: "gray",
  // confidentialité
  public: "info",
  internal: "primary",
  confidential: "error",
  // niveaux d'accès
  view: "gray",
  download: "info",
  edit: "primary",
  // demandes d'accès
  pending: "warning",
  approved: "success",
  rejected: "error",
};

/** Badge coloré pour une valeur d'énumération (statut, confidentialité, niveau…). */
export function ValueBadge({
  field,
  value,
}: {
  field: string;
  value: unknown;
}) {
  const t = useTranslations("ged");
  if (value === null || value === undefined || value === "") return <>—</>;
  const key = asText(value);
  return (
    <Badge variant="light" color={VALUE_COLORS[key] ?? "gray"} size="sm">
      {t(`values.${field}.${key}`)}
    </Badge>
  );
}

export function AlertMessage({
  tone = "error",
  children,
  onClose,
}: {
  tone?: "error" | "success" | "info";
  children: ReactNode;
  onClose?: () => void;
}) {
  if (!children) return null;
  const tones = {
    error: "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300",
    success:
      "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-300",
    info: "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300",
  };
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "mb-4 flex items-start justify-between gap-3 rounded-lg px-4 py-3 text-sm",
        tones[tone],
      )}
    >
      <span>{children}</span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 opacity-70 hover:opacity-100"
          aria-label="Fermer"
        >
          ×
        </button>
      )}
    </div>
  );
}

export function PaginationBar({
  page,
  lastPage,
  total,
  onPageChange,
}: {
  page: number;
  lastPage: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const t = useTranslations("ged");
  if (lastPage <= 1) {
    return (
      <div className="border-t border-gray-100 px-5 py-3 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
        {t("totalRecords", { total })}
      </div>
    );
  }
  return (
    <div className="flex items-center justify-between gap-3 border-t border-gray-100 px-5 py-3 dark:border-gray-800">
      <span className="text-xs text-gray-500 dark:text-gray-400">
        {t("pageOf", { page, lastPage, total })}
      </span>
      <div className="flex items-center gap-2">
        <Button
          size="icon-sm"
          variant="outline"
          aria-label={t("previousPage")}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeftIcon className="rtl:-scale-x-100" />
        </Button>
        <Button
          size="icon-sm"
          variant="outline"
          aria-label={t("nextPage")}
          disabled={page >= lastPage}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRightIcon className="rtl:-scale-x-100" />
        </Button>
      </div>
    </div>
  );
}

/** Carte blanche standard du template (titre + description + actions). */
export function SectionCard({
  title,
  description,
  actions,
  children,
  className,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]",
        className,
      )}
    >
      {(title || actions) && (
        <div className="flex flex-col gap-3 border-b border-gray-100 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800">
          <div>
            {title && (
              <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">
                {title}
              </h3>
            )}
            {description && (
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {description}
              </p>
            )}
          </div>
          {actions && (
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          )}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="px-5 py-10 text-center text-sm text-gray-500 dark:text-gray-400">
      {children}
    </div>
  );
}

/** Classes communes des <select> et <textarea> natifs (alignées sur l'Input du template). */
export const selectClassName =
  "h-11 w-full rounded-[10px] border border-gray-300 bg-white px-4 text-sm text-gray-800 outline-none focus:border-brand-300 focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
export const textareaClassName =
  "w-full rounded-[10px] border border-gray-300 bg-white px-4 py-3 text-sm text-gray-800 outline-none focus:border-brand-300 focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
