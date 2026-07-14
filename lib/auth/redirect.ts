import type { AppRole } from "@/components/layout/nav-items";
import { getDashboardHref } from "@/components/layout/nav-items";

export function dashboardPathForRole(role: string): string | null {
  if (role === "seller" || role === "admin") {
    return getDashboardHref(role as AppRole);
  }
  return null;
}
