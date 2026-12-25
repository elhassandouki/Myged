import RequireAuth from "@/features/auth/require-auth";
import { LookupsProvider } from "@/features/ged/hooks/lookups-provider";
import { gedRoutes } from "@/features/ged/routes";
import AppLayout from "@/components/layout/app-layout";
import CalendarPage from "@/pages/main/calendar";
import EcommercePage from "@/pages/main/dashboard/ecommerce";
import FormElementsPage from "@/pages/main/forms/form-elements";
import { BlankPage, Error404Page } from "@/pages/main/pages";
import ProfilePage from "@/pages/main/profile";
import BasicTablesPage from "@/pages/main/tables/basic-tables";
import SignInPage from "@/features/auth/sign-in/page";
import ForgotPasswordPage from "@/features/auth/forgot-password/page";
import PublicLinkPage from "@/features/ged/public-link/public-link-page";
import BarChartPage from "@/pages/others/charts/bar-chart";
import LineChartPage from "@/pages/others/charts/line-chart";
import Alerts from "@/pages/others/ui-elements/alerts";
import Avatars from "@/pages/others/ui-elements/avatars";
import Badges from "@/pages/others/ui-elements/badges";
import Buttons from "@/pages/others/ui-elements/buttons";
import Images from "@/pages/others/ui-elements/images";
import Videos from "@/pages/others/ui-elements/videos";
import "flatpickr/dist/flatpickr.css";
import { Route, Routes } from "react-router";

export default function App() {
  return (
    <Routes>
      <Route element={<RequireAuth />}>
        <Route
          element={
            <LookupsProvider>
              <AppLayout />
            </LookupsProvider>
          }
        >
          {/* MYGED : tableau de bord (/) et profil (/profile) sont fournis par gedRoutes */}
          {gedRoutes.map(({ path, element }) => (
            <Route key={path} path={path} element={element} />
          ))}
          {/* Pages de démonstration du template, conservées */}
          <Route path="/ecommerce" element={<EcommercePage />} />
          <Route path="/template/profile" element={<ProfilePage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/blank" element={<BlankPage />} />
          <Route path="/form-elements" element={<FormElementsPage />} />
          <Route path="/basic-tables" element={<BasicTablesPage />} />
          <Route path="/alerts" element={<Alerts />} />
          <Route path="/avatars" element={<Avatars />} />
          <Route path="/badge" element={<Badges />} />
          <Route path="/buttons" element={<Buttons />} />
          <Route path="/images" element={<Images />} />
          <Route path="/videos" element={<Videos />} />
          <Route path="/line-chart" element={<LineChartPage />} />
          <Route path="/bar-chart" element={<BarChartPage />} />
        </Route>
      </Route>

      <Route path="/signin" element={<SignInPage />} />
      {/* MYGED : mot de passe oublié (code envoyé par e-mail, 0000 en démonstration) */}
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      {/* MYGED : lien public (sans compte), avec saisie du mot de passe si protégé */}
      <Route path="/l/:token" element={<PublicLinkPage />} />

      <Route path="/error-404" element={<Error404Page />} />
      <Route path="*" element={<Error404Page />} />
    </Routes>
  );
}
