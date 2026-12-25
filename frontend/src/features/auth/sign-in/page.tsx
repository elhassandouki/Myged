/** MYGED : page de connexion E-docyra (maquette validée). */
import AuthLayout from "@/features/auth/auth-layout";
import { useTranslations } from "@/i18n";
import SignInFormFields from "./form";

export default function SignInPage() {
  const t = useTranslations("auth");

  return (
    <AuthLayout
      metaTitle={t("metaTitle")}
      metaDescription={t("intro")}
      heading={t("heading")}
      intro={t("intro")}
    >
      <SignInFormFields />
    </AuthLayout>
  );
}
