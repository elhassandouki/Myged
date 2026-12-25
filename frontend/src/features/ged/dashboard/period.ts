/**
 * Périodes du tableau de bord : libellés des dates, des axes et des évolutions.
 */
import type { DashboardPeriod, DashboardUnit } from "@/features/ged/api/types";

/** Périodes proposées en onglets ; « custom » (du … au …) s'y ajoute. */
export const PERIODS: DashboardPeriod[] = ["day", "week", "month", "year"];

const addDays = (value: Date, days: number) => {
  const day = new Date(value);
  day.setDate(value.getDate() + days);
  return day;
};

const date = (value: string) => new Date(value);

function format(
  value: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
) {
  return new Intl.DateTimeFormat(locale, options).format(date(value));
}

/** Plage lisible d'une période : « lun. 14 – dim. 20 déc. », « décembre 2026 »… */
export function rangeLabel(
  key: DashboardPeriod,
  start: string,
  end: string,
  locale: string,
): string {
  switch (key) {
    case "custom": {
      const from = date(start);
      const to = date(end);
      const full: Intl.DateTimeFormatOptions = {
        day: "numeric",
        month: "short",
        year: "numeric",
      };
      if (from.toDateString() === to.toDateString()) {
        return format(start, locale, { weekday: "short", ...full });
      }
      const sameYear = from.getFullYear() === to.getFullYear();
      const first = format(
        start,
        locale,
        sameYear ? { day: "numeric", month: "short" } : full,
      );
      return `${first} – ${format(end, locale, full)}`;
    }
    case "day":
      return format(start, locale, {
        weekday: "short",
        day: "numeric",
        month: "short",
      });
    case "week": {
      const sameMonth = date(start).getMonth() === date(end).getMonth();
      const from = format(
        start,
        locale,
        sameMonth
          ? { weekday: "short", day: "numeric" }
          : { weekday: "short", day: "numeric", month: "short" },
      );
      const to = format(end, locale, {
        weekday: "short",
        day: "numeric",
        month: "short",
      });
      return `${from} – ${to}`;
    }
    case "month":
      return format(start, locale, { month: "long", year: "numeric" });
    case "year":
      return format(start, locale, { year: "numeric" });
  }
}

/** Libellés de l'axe horizontal (un par heure, jour ou mois). */
export function axisLabels(
  key: DashboardPeriod,
  start: string,
  count: number,
  locale: string,
  unit?: DashboardUnit,
): string[] {
  const origin = date(start);
  return Array.from({ length: count }, (_, index) => {
    switch (key) {
      case "custom":
        if (unit === "hour") return `${String(index).padStart(2, "0")}h`;
        if (unit === "month") {
          return new Intl.DateTimeFormat(locale, {
            month: "short",
            year: "2-digit",
          }).format(
            new Date(origin.getFullYear(), origin.getMonth() + index, 1),
          );
        }
        return new Intl.DateTimeFormat(locale, {
          day: "numeric",
          month: "short",
        }).format(addDays(origin, index));
      case "day":
        return `${String(index).padStart(2, "0")}h`;
      case "week": {
        const day = new Date(origin);
        day.setDate(origin.getDate() + index);
        return new Intl.DateTimeFormat(locale, {
          weekday: "short",
          day: "numeric",
        }).format(day);
      }
      case "month":
        return String(index + 1);
      case "year":
        return new Intl.DateTimeFormat(locale, { month: "short" }).format(
          new Date(origin.getFullYear(), index, 1),
        );
    }
  });
}

/** Nom d'un « seau » de la période de comparaison, pour l'infobulle. */
export function previousBucketLabel(
  key: DashboardPeriod,
  previousStart: string,
  index: number,
  locale: string,
  unit?: DashboardUnit,
): string {
  const origin = date(previousStart);
  switch (key) {
    case "custom":
      if (unit === "hour") return `${String(index).padStart(2, "0")}h`;
      if (unit === "month") {
        return new Intl.DateTimeFormat(locale, {
          month: "long",
          year: "numeric",
        }).format(new Date(origin.getFullYear(), origin.getMonth() + index, 1));
      }
      return new Intl.DateTimeFormat(locale, {
        weekday: "short",
        day: "numeric",
        month: "short",
      }).format(addDays(origin, index));
    case "day":
      return `${String(index).padStart(2, "0")}h`;
    case "week":
    case "month": {
      const day = new Date(origin);
      day.setDate(origin.getDate() + index);
      return new Intl.DateTimeFormat(locale, {
        weekday: "short",
        day: "numeric",
        month: "short",
      }).format(day);
    }
    case "year":
      return new Intl.DateTimeFormat(locale, {
        month: "long",
        year: "numeric",
      }).format(new Date(origin.getFullYear(), index, 1));
  }
}

export type Trend = "up" | "down" | "flat" | "new";

/** Évolution en pourcentage entre la période en cours et la comparaison. */
export function percentChange(
  current: number,
  previous: number,
  locale: string,
): { trend: Trend; label: string } {
  if (previous === 0) {
    return current > 0
      ? { trend: "new", label: "" }
      : { trend: "flat", label: "0 %" };
  }
  const change = ((current - previous) / previous) * 100;
  const label = new Intl.NumberFormat(locale, {
    maximumFractionDigits: Math.abs(change) < 10 ? 1 : 0,
  }).format(Math.abs(change));
  if (Math.abs(change) < 0.05) return { trend: "flat", label: "0 %" };
  return { trend: change > 0 ? "up" : "down", label: `${label} %` };
}

export function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(value);
}
