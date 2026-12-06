import type { ReactNode } from "react";
import DepartmentsPage from "./organization/departments";
import UsersPage from "./organization/users";
import ResourcePage from "./resource-page";
import SecurityPage from "./security-page";

export const gedRoutes: { path: string; element: ReactNode }[] = [
  { path: "/departments", element: <DepartmentsPage /> },
  { path: "/users", element: <UsersPage /> },
  { path: "/documents", element: <ResourcePage resource="documents" /> },
  {
    path: "/document-versions",
    element: <ResourcePage resource="documentVersions" />,
  },
  { path: "/folders", element: <ResourcePage resource="folders" /> },
  { path: "/categories", element: <ResourcePage resource="categories" /> },
  { path: "/tags", element: <ResourcePage resource="tags" /> },
  { path: "/shares", element: <ResourcePage resource="shares" /> },
  { path: "/share-links", element: <ResourcePage resource="shareLinks" /> },
  {
    path: "/access-requests",
    element: <ResourcePage resource="accessRequests" />,
  },
  { path: "/favorites", element: <ResourcePage resource="favorites" /> },
  { path: "/comments", element: <ResourcePage resource="comments" /> },
  { path: "/activity", element: <ResourcePage resource="activityLogs" /> },
  {
    path: "/notifications",
    element: <ResourcePage resource="notifications" />,
  },
  { path: "/roles", element: <SecurityPage kind="roles" /> },
  { path: "/permissions", element: <SecurityPage kind="permissions" /> },
];
