/**
 * MYGED : courbe des dépôts du tableau de bord, dans son propre fichier.
 * ApexCharts représente la moitié du poids de l'application : ce fichier est
 * chargé à part (React.lazy dans widgets.tsx), seulement quand la courbe s'affiche.
 */
import { useTheme } from "@/contexts";
import type { ApexOptions } from "apexcharts";
import ReactApexChart from "react-apexcharts";

const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Courbe des dépôts : période en cours (aire) et période de comparaison (pointillés). */
export default function UploadsChart({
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
      // Longue période personnalisée (un point par jour) : 8 dates sur l'axe
      tickAmount: labels.length > 31 ? 8 : undefined,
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
