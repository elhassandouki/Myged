import RequirePermission from "@/features/auth/require-permission";
import { lazyWithReload } from "@/utils/lazy-with-reload";
import type { ReactNode } from "react";
import { gedNavPermissions } from "./navigation";

// MYGED : chaque page est téléchargée à sa première ouverture (React.lazy).
// Le <Suspense> qui affiche « Chargement… » est posé dans App.tsx, sous le menu.
const GedDashboardPage = lazyWithReload(() => import("./dashboard"));
const GedProfilePage = lazyWithReload(() => import("./profile"));
const HelpPage = lazyWithReload(() => import("./help/help-page"));
const AboutPage = lazyWithReload(() => import("./help/about-page"));
const DepartmentsPage = lazyWithReload(
  () => import("./organization/departments"),
);
const UsersPage = lazyWithReload(() => import("./organization/users"));
const BackupsPage = lazyWithReload(() => import("./backups/backups-page"));
const ResourcePage = lazyWithReload(() => import("./resource-page"));
const DocumentDetailPage = lazyWithReload(
  () => import("./documents/document-detail-page"),
);
const SecurityPage = lazyWithReload(() => import("./security-page"));

const guard = (key: string, element: ReactNode) => (
  <RequirePermission permission={gedNavPermissions[key]}>
    {element}
  </RequirePermission>
);

/** Routes de l'application GED (montées dans App.tsx, sous le layout authentifié). */
export const gedRoutes: { path: string; element: ReactNode }[] = [
  { path: "/", element: <GedDashboardPage /> },
  { path: "/profile", element: <GedProfilePage /> },
  // Menu du profil : assistance et informations sur l'établissement
  { path: "/help", element: <HelpPage /> },
  { path: "/about", element: <AboutPage /> },
  { path: "/departments", element: guard("departments", <DepartmentsPage />) },
  { path: "/users", element: guard("users", <UsersPage />) },
  { path: "/backups", element: guard("backups", <BackupsPage />) },
  {
    path: "/documents",
    element: guard(
      "documents",
      <ResourcePage key="documents" resource="documents" />,
    ),
  },
  {
    path: "/documents/:id",
    element: guard("documents", <DocumentDetailPage />),
  },
  {
    path: "/document-versions",
    element: guard(
      "documentVersions",
      <ResourcePage key="documentVersions" resource="documentVersions" />,
    ),
  },
  {
    path: "/folders",
    element: guard(
      "folders",
      <ResourcePage key="folders" resource="folders" />,
    ),
  },
  {
    path: "/categories",
    element: guard(
      "categories",
      <ResourcePage key="categories" resource="categories" />,
    ),
  },
  // Étiquettes globales (proposées à tous), gérées ici par l'administration.
  // Une étiquette créée depuis le formulaire d'un document reste personnelle.
  {
    path: "/tags",
    element: guard("tags", <ResourcePage key="tags" resource="tags" />),
  },
  {
    path: "/shares",
    element: guard(
      "sharedDocuments",
      <ResourcePage key="shares" resource="shares" />,
    ),
  },
  {
    path: "/share-links",
    element: guard(
      "shareLinks",
      <ResourcePage key="shareLinks" resource="shareLinks" />,
    ),
  },
  {
    path: "/access-requests",
    element: <ResourcePage key="accessRequests" resource="accessRequests" />,
  },
  {
    path: "/favorites",
    element: <ResourcePage key="favorites" resource="favorites" />,
  },
  {
    path: "/comments",
    element: guard(
      "comments",
      <ResourcePage key="comments" resource="comments" />,
    ),
  },
  {
    path: "/activity",
    element: <ResourcePage key="activityLogs" resource="activityLogs" />,
  },
  {
    path: "/notifications",
    element: <ResourcePage key="notifications" resource="notifications" />,
  },
  {
    path: "/roles",
    element: guard("roles", <SecurityPage key="roles" kind="roles" />),
  },
];
