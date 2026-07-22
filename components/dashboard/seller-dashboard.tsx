import { SellerCatalogQrAction } from "@/components/catalog/seller-catalog-qr";
import { DailySalesChart } from "@/components/dashboard/daily-sales-chart";
import { ExpensesCard } from "@/components/dashboard/expenses-card";
import { ReceivablesCard } from "@/components/dashboard/receivables-card";
import { StockAlertsCard } from "@/components/dashboard/stock-alerts-card";
import { TodayKpiCards } from "@/components/dashboard/today-kpi-cards";
import { TopProductsCard } from "@/components/dashboard/top-products-card";
import { PageHeader } from "@/components/management/page-header";
import type { SellerDashboardMetrics } from "@/lib/dashboard/seller-metrics";

export function SellerDashboard({
  storeId,
  storeName,
  metrics,
}: {
  storeId: string | number;
  storeName: string;
  metrics: SellerDashboardMetrics;
}) {
  return (
    <div className="@container/main flex flex-1 flex-col gap-2">
      <div className="flex flex-col gap-6 py-4 md:gap-6 md:py-6">
        <PageHeader
          title="Dashboard"
          description="Overview for your store."
          action={
            <SellerCatalogQrAction storeId={storeId} storeName={storeName} />
          }
        />

        <div className="flex flex-col gap-4 px-4 lg:px-6">
          <TodayKpiCards
            todaySales={metrics.todaySales}
            todayProfit={metrics.todayProfit}
            todayCount={metrics.todayCount}
            todayCashCollected={metrics.todayCashCollected}
          />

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
        </div>
      </div>
    </div>
  );
}
