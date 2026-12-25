/**
 * MYGED : mise en page du PDF « Exporter » du tableau de bord (impression).
 *
 * Même dessin que les e-mails E-docyra : logo et « Ville, le … » en haut, court
 * trait bleu, « Objet : … » ; en bas « E-docyra » et le site, puis une bande
 * dégradée. L'en-tête et le pied de page se répètent sur chaque page : le tableau
 * réserve leur place (thead / tfoot répétés par le navigateur à chaque page).
 * À l'écran, rien de tout cela n'apparaît (voir dashboard.css).
 */
import type { DashboardData } from "@/features/ged/api/types";
import type { ReactNode } from "react";
import { rangeLabel } from "./period";

type Translate = (
  key: string,
  values?: Record<string, string | number | Date>,
) => string;

/** « 25 décembre 2026 », « 1er décembre 2026 » en français (date AAAA-MM-JJ du serveur). */
function longDate(isoDay: string, locale: string): string {
  const [year, month, day] = isoDay.split("-").map(Number);
  const value = new Date(year, month - 1, day);
  if (Number.isNaN(value.getTime())) return isoDay;
  const text = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(value);
  return locale === "fr" && day === 1 ? text.replace(/^1(?=\s)/, "1er") : text;
}

export function ReportFrame({
  data,
  locale,
  t,
  children,
}: {
  data: DashboardData | null;
  locale: string;
  t: Translate;
  children: ReactNode;
}) {
  const city = data?.report?.city ?? "Agadir";
  const website = data?.report?.website ?? "www.e-docyra.com";
  const today =
    data?.report?.date ?? data?.period.current.now.slice(0, 10) ?? "";
  const key = data?.period.key;

  return (
    <>
      <div className="ged-print-only ged-print-header" aria-hidden="true">
        <div className="ged-print-header-row">
          <img src="/images/logo/logo.svg" alt="" className="ged-print-logo" />
          <span className="ged-print-date">
            {t("report.dateLine", { city, date: longDate(today, locale) })}
          </span>
        </div>
        <div className="ged-print-accent" />
      </div>

      <div className="ged-print-only ged-print-footer" aria-hidden="true">
        <div className="ged-print-footer-row">
          <span>E-docyra</span>
          <span>{website}</span>
        </div>
        <div className="ged-print-band" />
      </div>

      <table className="ged-print-frame">
        <thead>
          <tr>
            <td>
              <div className="ged-print-space-top" />
            </td>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <div className="ged-print-content">
                {data && key && (
                  <div className="ged-print-only ged-print-subject">
                    <h1>
                      {t("report.subject", {
                        period: t(`periods.${key}`),
                        range: rangeLabel(
                          key,
                          data.period.current.start,
                          data.period.current.end,
                          locale,
                        ),
                      })}
                    </h1>
                    <p>
                      {t("report.comparison", {
                        previous: t(`previousPeriods.${key}`),
                        previousRange: rangeLabel(
                          key,
                          data.period.previous.start,
                          data.period.previous.end,
                          locale,
                        ),
                      })}
                    </p>
                  </div>
                )}
                {children}
              </div>
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <td>
              <div className="ged-print-space-bottom" />
            </td>
          </tr>
        </tfoot>
      </table>
    </>
  );
}
