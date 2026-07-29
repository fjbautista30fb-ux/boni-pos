import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboardIcon,
  PackageIcon,
  ShoppingCartIcon,
  StoreIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react";

export type AppRole = "admin" | "seller";

export type NavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
};

export const adminNav: NavItem[] = [
  {
    title: "Dashboard",
    url: "/admin/dashboard",
    icon: LayoutDashboardIcon,
  },
  {
    title: "Users",
    url: "/admin/user",
    icon: UsersIcon,
  },
  {
    title: "Stores",
    url: "/admin/store",
    icon: StoreIcon,
  },
  {
    title: "Inventory",
    url: "/admin/products",
    icon: PackageIcon,
  },
];

export const sellerNav: NavItem[] = [
  {
    title: "Dashboard",
    url: "/seller/dashboard",
    icon: LayoutDashboardIcon,
  },
  {
    title: "POS",
    url: "/seller/pos",
    icon: ShoppingCartIcon,
  },
  {
    title: "Inventory",
    url: "/seller/products",
    icon: PackageIcon,
  },
  {
    title: "Customers",
    url: "/seller/customers",
    icon: UsersIcon,
  },
  {
    title: "Expenses",
    url: "/seller/expenses",
    icon: WalletIcon,
  },
];

export function getNavItems(role: AppRole): NavItem[] {
  return role === "admin" ? adminNav : sellerNav;
}

export function getDashboardHref(role: AppRole): string {
  return role === "admin" ? "/admin/dashboard" : "/seller/dashboard";
}

export function getRoleTitle(role: AppRole): string {
  return role === "admin" ? "Admin" : "Seller";
}
