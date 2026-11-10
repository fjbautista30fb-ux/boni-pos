"use client";

import * as React from "react";
import Link from "next/link";

import { NavMain } from "@/components/nav-main";
import { NavUser } from "@/components/nav-user";
import {
  getDashboardHref,
  getNavItems,
  getRoleTitle,
  type AppRole,
} from "@/components/layout/nav-items";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { CommandIcon } from "lucide-react";

export function AppSidebar({
  role,
  badges,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  role: AppRole;
  badges?: Record<string, number>;
}) {
  const navItems = getNavItems(role);
  const roleTitle = getRoleTitle(role);
  const title = `${roleTitle} Dashboard`;
  const dashboardHref = getDashboardHref(role);
  const { setOpenMobile } = useSidebar();

  const user = {
    name: roleTitle,
    email: "",
    avatar: "",
  };

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="data-[slot=sidebar-menu-button]:p-1.5!"
              render={
                <Link
                  href={dashboardHref}
                  onClick={() => setOpenMobile(false)}
                />
              }
            >
              <CommandIcon className="size-5!" />
              <span className="text-base font-semibold">{title}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navItems} badges={badges} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
    </Sidebar>
  );
}
