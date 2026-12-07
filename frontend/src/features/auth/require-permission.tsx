import { useCan } from "@/features/auth/use-can";
import { useTranslations } from "@/i18n";
import { LockIcon } from "@/icons";
import type { ReactNode } from "react";
import { Link } from "react-router";

/** Affiche `children` seulement si l'utilisateur a au moins une des permissions. */
export default function RequirePermission({
  permission,
  children,
}: {
  permission?: string | string[];
  children: ReactNode;
}) {
  const can = useCan();
  const t = useTranslations("ged.forbidden");

  if (can(permission)) return <>{children}</>;

  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center dark:border-gray-800 dark:bg-white/[0.03]">
        <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-red-50 text-red-500 dark:bg-red-500/10">
          <LockIcon className="size-6" />
        </span>
        <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
          {t("title")}
        </h2>
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
          {t("description")}
        </p>
        <Link
          to="/"
          className="mt-5 inline-block text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
        >
          {t("back")}
        </Link>
      </div>
    </div>
  );
}
