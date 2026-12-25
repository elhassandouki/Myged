import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useTranslations } from "@/i18n";

interface BreadcrumbProps {
  pageTitle: string;
}

export function PageBreadcrumb({ pageTitle }: BreadcrumbProps) {
  // MYGED : « Accueil » traduit (fr / en / ar) au lieu de « Home » écrit en dur.
  const t = useTranslations("common");

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-title-lg font-semibold text-gray-800 dark:text-white/90">
        {pageTitle}
      </h2>

      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink to="/">{t("home")}</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{pageTitle}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  );
}
