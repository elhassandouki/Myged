import { PageMeta } from "@/components/shared/page-meta";
import { useTranslations } from "@/i18n";
import Error404 from "./index";

/** MYGED : page 404 traduite (fr / en / ar) au nom d'E-docyra. */
export default function Error404Page() {
  const t = useTranslations("notFound");

  return (
    <div>
      <PageMeta title={t("metaTitle")} description={t("message")} />
      <Error404
        title={t("error")}
        description={t("message")}
        homeLinkText={t("backHome")}
      />
    </div>
  );
}
