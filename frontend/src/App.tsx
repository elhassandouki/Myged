import RequireAuth from "@/features/auth/require-auth";
import { LookupsProvider } from "@/features/ged/hooks/lookups-provider";
import { gedRoutes } from "@/features/ged/routes";
import { PageLoader } from "@/components/shared/page-loader";
import { lazyWithReload } from "@/utils/lazy-with-reload";
import "flatpickr/dist/flatpickr.css";
import { Suspense } from "react";
import { Route, Routes } from "react-router";

// MYGED : chargement à la demande (React.lazy). La page de connexion ne télécharge
// que ce dont elle a besoin ; le menu et chaque page arrivent à leur première ouverture.
const AppLayout = lazyWithReload(
  () => import("@/components/layout/app-layout"),
);
const SignInPage = lazyWithReload(() => import("@/features/auth/sign-in/page"));
const ForgotPasswordPage = lazyWithReload(
  () => import("@/features/auth/forgot-password/page"),
);
const PublicLinkPage = lazyWithReload(
  () => import("@/features/ged/public-link/public-link-page"),
);
const Error404Page = lazyWithReload(
  () => import("@/pages/main/pages/error-404/page"),
);

export default function App() {
  return (
    <Suspense fallback={<PageLoader fullScreen />}>
      <Routes>
        <Route element={<RequireAuth />}>
          <Route
            element={
              <LookupsProvider>
                <AppLayout />
              </LookupsProvider>
            }
          >
            {/* MYGED : tableau de bord (/) et profil (/profile) sont fournis par gedRoutes.
                Le Suspense est sous le menu : seul le contenu affiche « Chargement… ». */}
            {gedRoutes.map(({ path, element }) => (
              <Route
                key={path}
                path={path}
                element={
                  <Suspense fallback={<PageLoader />}>{element}</Suspense>
                }
              />
            ))}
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
    </Suspense>
  );
}
