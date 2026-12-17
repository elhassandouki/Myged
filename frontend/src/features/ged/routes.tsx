import RequirePermission from "@/features/auth/require-permission";
import type { ReactNode } from "react";
import GedDashboardPage from "./dashboard";
import DocumentDetailPage from "./documents/document-detail-page";
import { gedNavPermissions } from "./navigation";
import DepartmentsPage from "./organization/departments";
import UsersPage from "./organization/users";
import GedProfilePage from "./profile";
import ResourcePage from "./resource-page";
import SecurityPage from "./security-page";

const guard = (key: string, element: ReactNode) => (
  <RequirePermission permission={gedNavPermissions[key]}>
    {element}
  </RequirePermission>
);

/** Routes de l'application GED (montées dans App.tsx, sous le layout authentifié). */
export const gedRoutes: { path: string; element: ReactNode }[] = [
  { path: "/", element: <GedDashboardPage /> },
  { path: "/profile", element: <GedProfilePage /> },
  { path: "/departments", element: guard("departments", <DepartmentsPage />) },
  { path: "/users", element: guard("users", <UsersPage />) },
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
  // MYGED (16/12) : plus d'écran de gestion des étiquettes ; elles se choisissent
  // ou se créent directement dans le formulaire d'un document.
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
  {
    path: "/permissions",
    element: guard(
      "permissions",
      <SecurityPage key="permissions" kind="permissions" />,
    ),
  },
];
