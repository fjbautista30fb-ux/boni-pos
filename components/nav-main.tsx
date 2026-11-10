"use client";

import { useState } from "react";
import { Collapsible } from "@base-ui/react/collapsible";
import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  isNavItemActive,
  isNavUrlActive,
  type NavItem,
} from "@/components/layout/nav-items";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

function NavCollapsibleItem({ item }: { item: NavItem }) {
  const { setOpenMobile } = useSidebar();
  const pathname = usePathname();
  const Icon = item.icon;
  const isActive = isNavItemActive(pathname, item);
  const [open, setOpen] = useState(isActive);
  const [wasActive, setWasActive] = useState(isActive);

  // Open the group when navigation lands inside it.
  if (isActive !== wasActive) {
    setWasActive(isActive);
    if (isActive) setOpen(true);
  }

  return (
    <SidebarMenuItem>
      <Collapsible.Root
        open={open}
        onOpenChange={setOpen}
        className="group/collapsible w-full"
      >
        <Collapsible.Trigger
          render={
            <SidebarMenuButton
              tooltip={item.title}
              isActive={isActive}
              className="relative data-active:text-sidebar-primary"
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
          <ChevronRightIcon
            className={cn(
              "ml-auto transition-transform",
              open && "rotate-90",
            )}
          />
        </Collapsible.Trigger>
        <Collapsible.Panel>
          <SidebarMenuSub>
            {item.items?.map((subItem) => {
              const isSubActive = isNavUrlActive(pathname, subItem.url);

              return (
                <SidebarMenuSubItem key={subItem.url}>
                  <SidebarMenuSubButton
                    isActive={isSubActive}
                    render={
                      <Link
                        href={subItem.url}
                        onClick={() => setOpenMobile(false)}
                      />
                    }
                  >
                    <span>{subItem.title}</span>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              );
            })}
          </SidebarMenuSub>
        </Collapsible.Panel>
      </Collapsible.Root>
    </SidebarMenuItem>
  );
}

function NavLinkItem({ item, badge }: { item: NavItem; badge?: number }) {
  const { setOpenMobile } = useSidebar();
  const pathname = usePathname();
  const Icon = item.icon;
  const isActive = isNavItemActive(pathname, item);

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        tooltip={item.title}
        isActive={isActive}
        className="relative data-active:text-sidebar-primary"
        render={
          <Link href={item.url} onClick={() => setOpenMobile(false)} />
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
      {badge ? <SidebarMenuBadge>{badge}</SidebarMenuBadge> : null}
    </SidebarMenuItem>
  );
}

export function NavMain({
  items,
  badges,
}: {
  items: NavItem[];
  /** Count shown next to a link, keyed by its url. */
  badges?: Record<string, number>;
}) {
  return (
    <SidebarGroup>
      <SidebarGroupContent className="flex flex-col gap-2">
        <SidebarMenu>
          {items.map((item) =>
            item.items?.length ? (
              <NavCollapsibleItem key={item.title} item={item} />
            ) : (
              <NavLinkItem
                key={item.title}
                item={item}
                badge={badges?.[item.url]}
              />
            ),
          )}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
