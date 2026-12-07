import { LayoutGridIcon, UserCircleIcon } from "@/icons";
import { gedAdminItems, gedNavItems } from "@/features/ged/navigation";
import type { NavItem } from "./types";

// MYGED : entrées de menu fournies par src/features/ged/navigation.tsx
export const navItems: NavItem[] = [
  {
    icon: <LayoutGridIcon className="size-6" />,
    key: "dashboard",
    path: "/",
  },
  ...gedNavItems,
  {
    icon: <UserCircleIcon className="size-6" />,
    key: "userProfile",
    path: "/profile",
  },
];

// MYGED : section « Administration » (libellé sidebar.groups.others surchargé)
export const othersItems: NavItem[] = [...gedAdminItems];

export const supportItems: NavItem[] = [];
