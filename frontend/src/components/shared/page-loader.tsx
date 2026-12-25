import { LoaderCircleIcon } from "@/icons/loader-circle";
import { useTranslations } from "@/i18n";
import { cn } from "@/utils";

/**
 * MYGED : indicateur affiché pendant le téléchargement d'une page (React.lazy).
 * Dans l'application, le menu et l'en-tête restent visibles : seul le contenu attend.
 */
export function PageLoader({
  fullScreen = false,
  className,
}: {
  fullScreen?: boolean;
  className?: string;
}) {
  const t = useTranslations("ged");

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center justify-center gap-2 text-sm text-gray-500 dark:text-gray-400",
        fullScreen ? "min-h-svh" : "min-h-[40vh]",
        className,
      )}
    >
      <LoaderCircleIcon
        aria-hidden="true"
        className="size-5 animate-spin text-brand-500"
      />
      {t("loading")}
    </div>
  );
}
