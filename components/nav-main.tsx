"use client";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import type { NavItem } from "@/components/layout/nav-items";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavMain({ items }: { items: NavItem[] }) {
  const { setOpenMobile } = useSidebar();
  const pathname = usePathname();

  return (
    <SidebarGroup>
      <SidebarGroupContent className="flex flex-col gap-2">
        <SidebarMenu>
          {items.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.url ||
              (pathname?.startsWith(`${item.url}/`) ?? false);

            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  tooltip={item.title}
                  isActive={isActive}
                  className="relative data-active:text-sidebar-primary"
                  render={
                    <Link
                      href={item.url}
                      onClick={() => setOpenMobile(false)}
                    />
                  }
                >
                  {isActive ? (
                    <span
                      aria-hidden
                      className="absolute inset-y-1 left-0 w-1 rounded-r-full bg-sidebar-primary"
                    />
                  ) : null}
                  <Icon />
                  <span>{item.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
