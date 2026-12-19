/**
 * Graphiques du tableau de bord. Les valeurs changent en douceur quand on
 * change de période : transitions CSS (barres, jauge), animation d'ApexCharts
 * (courbe) et chiffres qui défilent jusqu'à leur nouvelle valeur.
 */
import { useTheme } from "@/contexts";
import { cn } from "@/utils";
import type { ApexOptions } from "apexcharts";
import { useEffect, useRef, useState } from "react";
import ReactApexChart from "react-apexcharts";

const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Nombre qui passe de son ancienne à sa nouvelle valeur en ~0,6 s. */
export function useAnimatedNumber(value: number, duration = 600): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const shownRef = useRef(value);

  useEffect(() => {
    const instant = reducedMotion();
    from.current = shownRef.current;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = instant ? 1 : Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = from.current + (value - from.current) * eased;
      shownRef.current = next;
      setShown(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  return shown;
}

export function AnimatedNumber({
  value,
  format,
}: {
  value: number;
  format: (value: number) => string;
}) {
  const shown = useAnimatedNumber(value);
  return <>{format(Math.round(shown))}</>;
}

/** Courbe des dépôts : période en cours (aire) et période de comparaison (pointillés). */
export function UploadsChart({
  labels,
  current,
  previous,
  currentName,
  previousName,
  previousLabels,
  height = 260,
}: {
  labels: string[];
  current: (number | null)[];
  previous: number[];
  currentName: string;
  previousName: string;
  previousLabels: string[];
  height?: number;
}) {
  const { theme } = useTheme();
  const dark = theme === "dark";
  const axis = dark ? "#98A2B3" : "#667085";
  const options: ApexOptions = {
    chart: {
      type: "line",
      fontFamily: "inherit",
      toolbar: { show: false },
      zoom: { enabled: false },
      animations: {
        enabled: !reducedMotion(),
        speed: 550,
        animateGradually: { enabled: false },
        dynamicAnimation: { enabled: true, speed: 550 },
      },
    },
    colors: ["#465FFF", dark ? "#667085" : "#98A2B3"],
    stroke: { curve: "smooth", width: [2.6, 2], dashArray: [0, 6] },
    fill: {
      type: ["gradient", "solid"],
      gradient: {
        shadeIntensity: 0,
        opacityFrom: 0.28,
        opacityTo: 0,
        stops: [0, 95],
      },
      opacity: [1, 1],
    },
    markers: { size: 0, hover: { size: 5 } },
    dataLabels: { enabled: false },
    legend: { show: false },
    grid: {
      borderColor: dark ? "#1D2939" : "#F2F4F7",
      strokeDashArray: 0,
      xaxis: { lines: { show: false } },
    },
    xaxis: {
      categories: labels,
      axisBorder: { show: false },
      axisTicks: { show: false },
      tooltip: { enabled: false },
      labels: {
        style: { colors: axis, fontSize: "12px" },
        hideOverlappingLabels: true,
        rotate: 0,
      },
    },
    yaxis: {
      min: 0,
      forceNiceScale: true,
      labels: {
        style: { colors: [axis], fontSize: "12px" },
        formatter: (value: number) => String(Math.round(value)),
      },
    },
    tooltip: {
      shared: true,
      theme: dark ? "dark" : "light",
      x: { show: false },
      y: {
        formatter: (value, opts) => {
          if (value === null || value === undefined) return "—";
          const index = opts?.dataPointIndex ?? 0;
          const where =
            (opts?.seriesIndex ?? 0) === 0
              ? labels[index]
              : previousLabels[index];
          return `${value}  ·  ${where ?? ""}`;
        },
      },
    },
  };

  return (
    <ReactApexChart
      type="line"
      height={height}
      options={options}
      series={[
        { name: currentName, type: "area", data: current },
        { name: previousName, type: "line", data: previous },
      ]}
    />
  );
}

/** Barres par jour de la semaine ; le jour le plus actif est mis en avant. */
export function WeekdayBars({
  labels,
  values,
  ariaLabel,
}: {
  labels: string[];
  values: number[];
  ariaLabel: string;
}) {
  const max = Math.max(1, ...values);
  const top = values.indexOf(Math.max(...values));
  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className="flex min-h-44 flex-1 items-end gap-2"
    >
      {values.map((value, index) => {
        const highlight = index === top && value > 0;
        return (
          <div
            key={labels[index]}
            className="flex h-full flex-1 flex-col items-center gap-2"
          >
            <div className="relative flex w-full flex-1 items-end overflow-hidden rounded-lg bg-gray-100 dark:bg-white/[0.04]">
              <div
                className={cn(
                  "ged-anim w-full rounded-lg",
                  highlight ? "bg-brand-500" : "bg-gray-300 dark:bg-gray-700",
                )}
                style={{
                  height: `${Math.max(value ? 4 : 0, (value / max) * 100)}%`,
                }}
              />
              {highlight && (
                <span className="absolute inset-x-0 top-1 text-center text-xs font-semibold text-gray-800 dark:text-white/90">
                  {value}
                </span>
              )}
            </div>
            <span
              className={cn(
                "text-xs",
                highlight
                  ? "font-semibold text-brand-600 dark:text-brand-400"
                  : "text-gray-500 dark:text-gray-400",
              )}
            >
              {labels[index]}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Demi-jauge en pourcentage avec repère d'objectif. */
export function Gauge({
  percent,
  target,
  ariaLabel,
  children,
}: {
  percent: number;
  target: number;
  ariaLabel: string;
  children?: React.ReactNode;
}) {
  const radius = 90;
  const length = Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const angle = Math.PI * (1 - target / 100);
  const reached = clamped >= target;
  return (
    <div className="relative mx-auto w-full max-w-[260px]">
      <svg
        viewBox="0 0 220 124"
        role="img"
        aria-label={ariaLabel}
        className="w-full"
      >
        <path
          d="M20 112 A90 90 0 0 1 200 112"
          fill="none"
          strokeWidth="16"
          strokeLinecap="round"
          className="stroke-gray-200 dark:stroke-gray-800"
        />
        <path
          d="M20 112 A90 90 0 0 1 200 112"
          fill="none"
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - clamped / 100)}
          className={cn(
            "ged-anim",
            reached ? "stroke-green-500" : "stroke-brand-500",
          )}
        />
        <circle
          cx={110 + 104 * Math.cos(angle)}
          cy={112 - 104 * Math.sin(angle)}
          r="4.5"
          className="fill-gray-800 dark:fill-white"
        />
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
        {children}
      </div>
    </div>
  );
}

/** Petites barres (téléchargements par heure / jour / mois). */
export function MiniBars({
  values,
  labels,
  ariaLabel,
}: {
  values: (number | null)[];
  labels: string[];
  ariaLabel: string;
}) {
  const max = Math.max(1, ...values.map((value) => value ?? 0));
  const many = values.length > 12;
  return (
    <div role="img" aria-label={ariaLabel} className="flex flex-col gap-1.5">
      <div className={cn("flex h-16 items-end", many ? "gap-px" : "gap-1.5")}>
        {values.map((value, index) => (
          <div
            key={index}
            className="flex h-full flex-1 items-end"
            title={`${labels[index]} : ${value ?? "—"}`}
          >
            <div
              className={cn(
                "ged-anim w-full rounded-[4px]",
                value === null
                  ? "bg-gray-100 dark:bg-white/[0.04]"
                  : "bg-brand-500",
              )}
              style={{
                height:
                  value === null
                    ? "4px"
                    : `${Math.max(value ? 6 : 3, (value / max) * 100)}%`,
              }}
            />
          </div>
        ))}
      </div>
      {!many && (
        <div className="flex gap-1.5">
          {labels.map((label, index) => (
            <span
              key={index}
              className="flex-1 truncate text-center text-[11px] text-gray-500 dark:text-gray-400"
            >
              {label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Barre segmentée (répartition par statut, confidentialité…). */
export function SegmentBar({
  segments,
}: {
  segments: { key: string; value: number; className: string }[];
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  return (
    <div className="flex h-2.5 gap-[3px] overflow-hidden rounded-full bg-gray-100 dark:bg-white/[0.04]">
      {segments.map((segment) => (
        <div
          key={segment.key}
          className={cn("ged-anim h-full rounded-full", segment.className)}
          style={{
            flexGrow: total ? segment.value : 0,
            flexBasis: 0,
            minWidth: segment.value ? 6 : 0,
          }}
        />
      ))}
    </div>
  );
}
