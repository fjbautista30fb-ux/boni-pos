import { AppContent } from "@/components/app-content";
import { AppSidebar } from "@/components/app-sidebar";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { SiteHeader } from "@/components/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { getSessionProfile } from "@/lib/auth/session";
import { countPendingSignups } from "@/lib/queries/admin-users";
import React from "react";

async function pendingSignupCount(): Promise<number> {
  const profile = await getSessionProfile();
  if (profile?.role !== "admin") return 0;

  try {
    return await countPendingSignups();
  } catch {
    return 0;
  }
}

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pending = await pendingSignupCount();

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      <AppSidebar
        variant="inset"
        role="admin"
        badges={{ "/admin/user": pending }}
      />
      <SidebarInset>
        <SiteHeader title="Admin" />
        <AppContent>{children}</AppContent>
      </SidebarInset>
      <MobileBottomNav role="admin" />
    </SidebarProvider>
  );
}
