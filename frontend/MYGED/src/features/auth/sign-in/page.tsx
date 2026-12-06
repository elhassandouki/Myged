import { PageMeta } from "@/components/shared/page-meta";
import { useTranslations } from "@/i18n";
import SignInFormFields from "./form";

export default function SignInPage() {
  const t = useTranslations("auth");

  return (
    <>
      <PageMeta title="MYGED | Sign in" description="Sign in to MYGED." />
      <main className="flex min-h-svh items-center justify-center bg-gray-50 px-4 py-10 dark:bg-gray-950">
        <section className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-theme-sm sm:p-8 dark:border-gray-800 dark:bg-gray-900">
          <div className="mb-8">
            <p className="mb-2 text-sm font-semibold tracking-wide text-brand-500">
              MYGED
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
      </main>
    </>
  );
}
