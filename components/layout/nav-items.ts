import type { LucideIcon } from "lucide-react";
import {
  BarChart3Icon,
  LayoutDashboardIcon,
  PackageIcon,
  ShoppingCartIcon,
  StoreIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react";

export type AppRole = "admin" | "seller";

export type NavSubItem = {
  title: string;
  url: string;
};

export type NavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  items?: NavSubItem[];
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
    title: "Products",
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
    items: [
      { title: "Product", url: "/seller/products" },
      { title: "Restock List", url: "/seller/restock" },
      { title: "Stock In", url: "/seller/stock-in" },
      {
        title: "Stock Adjustment",
        url: "/seller/stock-adjustment",
      },
    ],
  },
  {
    title: "Customers",
    url: "/seller/customers",
    icon: UsersIcon,
  },
  {
    title: "Cash",
    url: "/seller/cash-drawer",
    icon: WalletIcon,
    items: [
      { title: "Cash Drawer", url: "/seller/cash-drawer" },
      { title: "Vault", url: "/seller/vault" },
      { title: "Expenses", url: "/seller/expenses" },
    ],
  },
  {
    title: "Reports",
    url: "/seller/reports",
    icon: BarChart3Icon,
    items: [
      { title: "Profit Report", url: "/seller/reports" },
      { title: "Daily Summary", url: "/seller/summary" },
    ],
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

export function isNavUrlActive(
  pathname: string | null | undefined,
  url: string,
): boolean {
  return (
    pathname === url || (pathname?.startsWith(`${url}/`) ?? false)
  );
}

export function isNavItemActive(
  pathname: string | null | undefined,
  item: NavItem,
): boolean {
  if (item.items?.length) {
    return item.items.some((sub) => isNavUrlActive(pathname, sub.url));
  }
  return isNavUrlActive(pathname, item.url);
}
