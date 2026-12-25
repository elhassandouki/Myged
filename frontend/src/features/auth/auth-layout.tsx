/**
 * MYGED : mise en page des écrans sans connexion (connexion, mot de passe
 * oublié), d'après la maquette validée. À gauche, panneau en dégradé avec le
 * logo et l'accroche (masqué sur petit écran) ; à droite, le contenu de la page.
 */
import { PageMeta } from "@/components/shared/page-meta";
import { EdocyraLogo, EdocyraSymbol } from "@/features/brand/edocyra-logo";
import { ChevronDownIcon } from "@/icons";
import { useChangeLocale, useLocale, useTranslations } from "@/i18n";
import { languages } from "@/i18n/languages";
import type { Locale } from "@/i18n/routing";
import type { ReactNode } from "react";

const HERO_BACKGROUND = [
  "radial-gradient(120% 80% at 10% 55%, #1E2A8C 0%, #2F3FD6 28%, rgba(70,95,255,0) 60%)",
  "radial-gradient(90% 70% at 85% 10%, #8EA6FF 0%, rgba(142,166,255,0) 60%)",
  "radial-gradient(80% 60% at 85% 80%, #A9BCFF 0%, rgba(169,188,255,0) 60%)",
  "linear-gradient(160deg, #7FA2FF 0%, #465FFF 45%, #5D74F5 100%)",
].join(", ");

export default function AuthLayout({
  metaTitle,
  metaDescription,
  heading,
  intro,
  children,
}: {
  metaTitle: string;
  metaDescription: string;
  heading: string;
  intro: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const changeLocale = useChangeLocale();

  return (
    <>
      <PageMeta title={metaTitle} description={metaDescription} />
      <main className="flex min-h-svh items-center justify-center bg-[#F2F4FF] px-6 py-10 font-outfit text-gray-900 dark:bg-gray-950 dark:text-white">
        <div className="flex w-full max-w-295 gap-4 rounded-[28px] bg-white p-3 shadow-[0_30px_80px_-20px_rgba(70,95,255,0.35)] min-[860px]:p-4 dark:bg-gray-900 dark:shadow-none">
          <section
            aria-hidden="true"
            style={{ background: HERO_BACKGROUND }}
            className="relative hidden min-h-170 min-w-0 flex-1 flex-col justify-between overflow-hidden rounded-[20px] p-10 text-white min-[860px]:flex"
          >
            <EdocyraLogo variant="white" className="text-[26px]" />
            <div className="flex max-w-105 flex-col gap-3.5">
              <p className="text-[17px] opacity-90">{t("heroEyebrow")}</p>
              <p className="text-4xl leading-[1.2] font-bold tracking-[-0.02em]">
                {t("heroTitle")}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-2.5">
                {(["tagVersions", "tagShares", "tagBackups"] as const).map(
                  (key) => (
                    <span
                      key={key}
                      className="rounded-full bg-[rgba(16,24,64,0.35)] px-3 py-1.5 text-[13px]"
                    >
                      {t(key)}
                    </span>
                  ),
                )}
              </div>
            </div>
          </section>

          <section className="relative flex min-w-0 flex-1 items-center justify-center px-2 pt-12 pb-8 sm:px-6 sm:py-10">
            <label className="absolute end-2 top-2 flex items-center text-xs text-gray-500 dark:text-gray-400">
              <span className="sr-only">{t("language")}</span>
              <select
                aria-label={t("language")}
                value={locale}
                onChange={(event) => changeLocale(event.target.value as Locale)}
                className="h-8 cursor-pointer appearance-none rounded-lg border border-gray-200 bg-white bg-none ps-2.5 pe-7 text-xs text-gray-600 focus:border-brand-500 focus:outline-hidden dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
              >
                {languages.map((language) => (
                  <option key={language.id} value={language.id}>
                    {language.name}
                  </option>
                ))}
              </select>
              <ChevronDownIcon className="pointer-events-none absolute end-2 size-3.5 text-gray-400" />
            </label>

            <div className="flex w-full max-w-100 flex-col gap-5.5">
              <div className="flex flex-col gap-2.5">
                {/* Logo complet sur petit écran (le panneau de gauche est masqué) */}
                <EdocyraLogo className="mb-2 self-start text-2xl min-[860px]:hidden dark:hidden" />
                <EdocyraLogo
                  variant="dark"
                  className="mb-2 hidden self-start text-2xl max-[859px]:dark:inline-flex"
                />
                <EdocyraSymbol className="hidden h-8 self-start min-[860px]:block dark:min-[860px]:hidden" />
                <EdocyraSymbol
                  variant="dark"
                  className="hidden h-8 self-start dark:min-[860px]:block"
                />
                <h1 className="text-[34px] leading-tight font-bold tracking-[-0.02em]">
                  {heading}
                </h1>
                <p className="text-[15px] leading-normal text-gray-500 dark:text-gray-400">
                  {intro}
                </p>
              </div>
              {children}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
