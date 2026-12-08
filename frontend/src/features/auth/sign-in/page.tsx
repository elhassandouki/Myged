import { PageMeta } from "@/components/shared/page-meta";
import { useChangeLocale, useLocale, useTranslations } from "@/i18n";
import { languages } from "@/i18n/languages";
import type { Locale } from "@/i18n/routing";
import SignInFormFields from "./form";

export default function SignInPage() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const changeLocale = useChangeLocale();

  return (
    <>
      <PageMeta title="ESEFA GED" description={t("description")} />
      <main className="flex min-h-svh items-center justify-center bg-gray-50 px-4 py-10 dark:bg-gray-950">
        <div className="w-full max-w-md">
          <div className="mb-3 flex justify-end">
            <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
              <span>{t("language")}</span>
              <select
                aria-label={t("language")}
                value={locale}
                onChange={(event) => changeLocale(event.target.value as Locale)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
              >
                {languages.map((language) => (
                  <option key={language.id} value={language.id}>
                    {language.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        <section className="w-full rounded-2xl border border-gray-200 bg-white p-6 shadow-theme-sm sm:p-8 dark:border-gray-800 dark:bg-gray-900">
          <div className="mb-8">
            <p className="mb-2 text-sm font-semibold tracking-wide text-brand-500">
              ESEFA GED
            </p>
            <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
              {t("title")}
            </h1>
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              {t("description")}
            </p>
          </div>
          <SignInFormFields />
        </section>
        </div>
      </main>
    </>
  );
}
