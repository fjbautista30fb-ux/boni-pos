import { AppContent } from "@/components/app-content";
import { AppSidebar } from "@/components/app-sidebar";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { StoreSwitcher } from "@/components/layout/store-switcher";
import { SiteHeader } from "@/components/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { getSellerStoreContext } from "@/lib/auth/session";
import React from "react";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const storeContext = await getSellerStoreContext();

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
        <SiteHeader
          title="Seller"
          actions={
            storeContext ? (
              <StoreSwitcher
                stores={storeContext.stores}
                activeStoreId={storeContext.activeStoreId}
              />
            ) : null
          }
        />
        <AppContent>{children}</AppContent>
      </SidebarInset>
      <MobileBottomNav role="seller" />
    </SidebarProvider>
  );
}
