import { useAuth } from "@/features/auth/use-auth";
import { Navigate, Outlet, useLocation } from "react-router";
import { useTranslations } from "@/i18n";

export default function RequireAuth() {
  const { user, loading } = useAuth();
  const t = useTranslations("auth");
  const location = useLocation();
  if (loading)
    return <div className="p-8 text-center text-gray-500">{t("loading")}</div>;
  if (!user)
    return <Navigate to="/signin" replace state={{ from: location }} />;
  return <Outlet />;
}
