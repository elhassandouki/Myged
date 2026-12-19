import {
  ArchiveIcon,
  ChatIcon,
  ClockIcon,
  DatabaseIcon,
  FileIcon,
  FloppyDiscIcon,
  FolderIcon,
  GroupIcon,
  InboxIcon,
  KeyIcon,
  LinkIcon,
  ShareIcon,
  StarIcon,
  TagIcon,
  UserCircleIcon,
} from "@/icons";
import type { NavItem } from "@/components/layout/app-layout/sidebar/types";
import { useCan } from "@/features/auth/use-can";
import { useCallback } from "react";

/** Menu GED : usage quotidien (section « Menu » de la barre latérale). */
export const gedNavItems: NavItem[] = [
  {
    icon: <FileIcon className="size-6" />,
    key: "documents",
    path: "/documents",
  },
  { icon: <FolderIcon className="size-6" />, key: "folders", path: "/folders" },
  {
    icon: <StarIcon className="size-6" />,
    key: "favorites",
    path: "/favorites",
  },
  {
    icon: <ShareIcon className="size-6" />,
    key: "sharedDocuments",
    path: "/shares",
  },
  {
    icon: <LinkIcon className="size-6" />,
    key: "shareLinks",
    path: "/share-links",
  },
  {
    icon: <ClockIcon className="size-6" />,
    key: "accessRequests",
    path: "/access-requests",
  },
  { icon: <ChatIcon className="size-6" />, key: "comments", path: "/comments" },
  {
    icon: <ArchiveIcon className="size-6" />,
    key: "documentVersions",
    path: "/document-versions",
  },
  {
    icon: <InboxIcon className="size-6" />,
    key: "notifications",
    path: "/notifications",
  },
  {
    icon: <ArchiveIcon className="size-6" />,
    key: "activityLog",
    path: "/activity",
  },
];

/** Référentiels et administration (section « Administration »). */
export const gedAdminItems: NavItem[] = [
  {
    icon: <DatabaseIcon className="size-6" />,
    key: "categories",
    path: "/categories",
  },
  { icon: <TagIcon className="size-6" />, key: "tags", path: "/tags" },
  {
    icon: <GroupIcon className="size-6" />,
    key: "departments",
    path: "/departments",
  },
  { icon: <UserCircleIcon className="size-6" />, key: "users", path: "/users" },
  { icon: <GroupIcon className="size-6" />, key: "roles", path: "/roles" },
  {
    icon: <KeyIcon className="size-6" />,
    key: "permissions",
    path: "/permissions",
  },
  {
    icon: <FloppyDiscIcon className="size-6" />,
    key: "backups",
    path: "/backups",
  },
];

/**
 * Permission Spatie nécessaire pour afficher une entrée de menu (et ouvrir la page).
 * Absent = accessible à tout utilisateur connecté.
 */
export const gedNavPermissions: Record<string, string | string[]> = {
  documents: "documents.view",
  documentVersions: "documents.view",
  comments: "documents.view",
  folders: "folders.view",
  sharedDocuments: "documents.share",
  shareLinks: "documents.share",
  categories: "categories.manage",
  tags: "tags.manage",
  departments: ["users.manage", "departments.manage"],
  users: "users.manage",
  roles: "roles.manage",
  permissions: "roles.manage",
  // Aucune permission en base : seul l'administrateur (tous les droits) y accède
  backups: "backups.manage",
};

/** Filtre une liste d'entrées de menu selon les permissions de l'utilisateur connecté. */
export function useNavItemFilter() {
  const can = useCan();
  return useCallback(
    (items: NavItem[]) =>
      items.filter((item) => can(gedNavPermissions[item.key])),
    [can],
  );
}
