import { AppContent } from "@/components/app-content";
import { AppSidebar } from "@/components/app-sidebar";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { SiteHeader } from "@/components/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import React from "react";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      <AppSidebar variant="inset" role="seller" />
      <SidebarInset>
        <SiteHeader title="Seller" />
        <AppContent>{children}</AppContent>
      </SidebarInset>
      <MobileBottomNav role="seller" />
    </SidebarProvider>
  );
}
