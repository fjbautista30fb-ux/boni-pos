"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import {
  getNavItems,
  type AppRole,
} from "@/components/layout/nav-items";

export function MobileBottomNav({ role }: { role: AppRole }) {
  const pathname = usePathname();
  const items = getNavItems(role);

  return (
    <nav
      aria-label="Primary"
      className="bg-background/95 supports-backdrop-filter:bg-background/80 fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="flex h-16 items-stretch justify-around px-1">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.url ||
            (pathname?.startsWith(`${item.url}/`) ?? false);

          return (
            <li key={item.url} className="flex min-w-0 flex-1">
              <Link
                href={item.url}
                className={cn(
                  "text-muted-foreground flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors",
                  isActive && "text-foreground"
                )}
              >
                <Icon
                  className={cn("size-5 shrink-0", isActive && "text-primary")}
                  aria-hidden
                />
                <span className="truncate">{item.title}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
