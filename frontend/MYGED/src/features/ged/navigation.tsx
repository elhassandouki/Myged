import {
  ArchiveIcon,
  ChatIcon,
  ClockIcon,
  DatabaseIcon,
  FileIcon,
  FolderIcon,
  GroupIcon,
  InboxIcon,
  KeyIcon,
  ShareIcon,
  StarIcon,
  TagIcon,
  TicketIcon,
  UserCircleIcon,
} from "@/icons";
import type { NavItem } from "@/components/layout/app-layout/sidebar/types";

export const gedNavItems: NavItem[] = [
  {
    icon: <GroupIcon className="size-6" />,
    key: "departments",
    path: "/departments",
  },
  { icon: <UserCircleIcon className="size-6" />, key: "users", path: "/users" },
  {
    icon: <FileIcon className="size-6" />,
    key: "documents",
    path: "/documents",
  },
  {
    icon: <ArchiveIcon className="size-6" />,
    key: "documentVersions",
    path: "/document-versions",
  },
  { icon: <FolderIcon className="size-6" />, key: "folders", path: "/folders" },
  {
    icon: <DatabaseIcon className="size-6" />,
    key: "categories",
    path: "/categories",
  },
  { icon: <TagIcon className="size-6" />, key: "tags", path: "/tags" },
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
    icon: <TicketIcon className="size-6" />,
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
    icon: <InboxIcon className="size-6" />,
    key: "notifications",
    path: "/notifications",
  },
  {
    icon: <ArchiveIcon className="size-6" />,
    key: "activityLog",
    path: "/activity",
  },
  { icon: <GroupIcon className="size-6" />, key: "roles", path: "/roles" },
  {
    icon: <KeyIcon className="size-6" />,
    key: "permissions",
    path: "/permissions",
  },
];
