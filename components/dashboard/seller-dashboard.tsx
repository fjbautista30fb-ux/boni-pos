import { SellerCatalogQrAction } from "@/components/catalog/seller-catalog-qr";
import { DailySalesChart } from "@/components/dashboard/daily-sales-chart";
import { DashboardViewToggle } from "@/components/dashboard/dashboard-view-toggle";
import { ExpensesCard } from "@/components/dashboard/expenses-card";
import { ReceivablesCard } from "@/components/dashboard/receivables-card";
import { StockAlertsCard } from "@/components/dashboard/stock-alerts-card";
import {
  StoreComparisonCard,
  type StoreBreakdownRow,
} from "@/components/dashboard/store-comparison-card";
import { TodayKpiCards } from "@/components/dashboard/today-kpi-cards";
import { TopProductsCard } from "@/components/dashboard/top-products-card";
import { PageHeader } from "@/components/management/page-header";
import type { SellerDashboardMetrics } from "@/lib/dashboard/seller-metrics";

export function SellerDashboard({
  storeId,
  storeName,
  metrics,
  view = "store",
  canViewAll = false,
  breakdown = [],
}: {
  storeId: string | number;
  storeName: string;
  metrics: SellerDashboardMetrics;
  view?: "store" | "all";
  /** Seller belongs to more than one store. */
  canViewAll?: boolean;
  breakdown?: StoreBreakdownRow[];
}) {
  const isAll = view === "all";

  return (
    <div className="@container/main flex flex-1 flex-col gap-2">
      <div className="flex flex-col gap-6 py-4 md:gap-6 md:py-6">
        <PageHeader
          title="Dashboard"
          description={
            isAll
              ? `Overview across all ${breakdown.length} of your stores.`
              : `Overview for ${storeName}.`
          }
          action={
            canViewAll ? (
              <DashboardViewToggle view={view} storeName={storeName} />
            ) : (
              <SellerCatalogQrAction storeId={storeId} storeName={storeName} />
            )
          }
        />

        <div className="flex flex-col gap-4 px-4 lg:px-6">
          <TodayKpiCards
            todaySales={metrics.todaySales}
            todayProfit={metrics.todayProfit}
            todayCount={metrics.todayCount}
            todayCashCollected={metrics.todayCashCollected}
          />

          {isAll ? <StoreComparisonCard rows={breakdown} /> : null}

          <div className="grid grid-cols-1 gap-4 @3xl/main:grid-cols-2">
            <ReceivablesCard
              receivables={metrics.receivables}
              receivablesCount={metrics.receivablesCount}
            />
            <ExpensesCard
              todayExpenses={metrics.todayExpenses}
              todayExpensesCount={metrics.todayExpensesCount}
            />
          </div>

          <DailySalesChart data={metrics.dailySales} />

          <div className="grid grid-cols-1 gap-4 @3xl/main:grid-cols-2">
            <TopProductsCard products={metrics.topProducts} />
            <StockAlertsCard alerts={metrics.stockAlerts} />
          </div>

          {canViewAll && !isAll ? (
            <div className="flex justify-end">
              <SellerCatalogQrAction storeId={storeId} storeName={storeName} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
