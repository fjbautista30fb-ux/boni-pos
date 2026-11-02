import { SellerDashboard } from "@/components/dashboard/seller-dashboard";
import type { StoreBreakdownRow } from "@/components/dashboard/store-comparison-card";
import { requireSellerContext } from "@/lib/auth/session";
import { APP_UTC_OFFSET, todayKey } from "@/lib/app-time";
import {
  computeSellerDashboardMetrics,
  dashboardSalesWindowStart,
} from "@/lib/dashboard/seller-metrics";
import { EXPENSE_SELECT } from "@/lib/queries/expenses";
import { fetchAllPages } from "@/lib/queries/paginate";
import {
  mapTransactionRows,
  TRANSACTION_WITH_ITEMS_SELECT,
  type TransactionRow,
} from "@/lib/queries/transaction-mappers";
import type { Expense } from "@/types/expense";
import type { Product } from "@/types/product";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { storeId, storeIds } = await requireSellerContext();
  const { view: viewParam } = await searchParams;

  const canViewAll = storeIds.length > 1;
  const view = canViewAll && viewParam === "all" ? "all" : "store";
  const scope = view === "all" ? storeIds : [storeId];

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  // The dashboard only shows today, the last 7 days, and open utang, so only
  // those sales are loaded. Every query pages past PostgREST's 1000-row cap.
  const windowStart = `${dashboardSalesWindowStart()}T00:00:00${APP_UTC_OFFSET}`;
  const today = todayKey();

  const [
    { data: stores },
    products,
    recentSales,
    openOlderSales,
    expensesResult,
  ] = await Promise.all([
    supabase
      .from("store")
      .select("id, store_name")
      .in("id", scope)
      .order("store_name", { ascending: true }),
    fetchAllPages<Product>(
      (from, to) =>
        supabase
          .from("product")
          .select()
          .in("store_id", scope)
          .eq("is_active", true)
          .order("id", { ascending: true })
          .range(from, to) as unknown as PromiseLike<{
          data: Product[] | null;
          error: { message: string } | null;
        }>,
    ),
    fetchAllPages<TransactionRow>(
      (from, to) =>
        supabase
          .from("transaction")
          .select(TRANSACTION_WITH_ITEMS_SELECT)
          .in("store_id", scope)
          .gte("created_at", windowStart)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(from, to) as unknown as PromiseLike<{
          data: TransactionRow[] | null;
          error: { message: string } | null;
        }>,
    ),
    // Unpaid / partial sales older than the window still count as receivables.
    fetchAllPages<TransactionRow>(
      (from, to) =>
        supabase
          .from("transaction")
          .select(TRANSACTION_WITH_ITEMS_SELECT)
          .in("store_id", scope)
          .lt("created_at", windowStart)
          .in("payment_status", ["Unpaid", "Partial"])
          .order("id", { ascending: false })
          .range(from, to) as unknown as PromiseLike<{
          data: TransactionRow[] | null;
          error: { message: string } | null;
        }>,
    ),
    fetchAllPages<Expense>(
      (from, to) =>
        supabase
          .from("expense")
          .select(EXPENSE_SELECT)
          .in("store_id", scope)
          .gte("expense_date", today)
          .order("id", { ascending: true })
          .range(from, to) as unknown as PromiseLike<{
          data: Expense[] | null;
          error: { message: string } | null;
        }>,
    ).then((rows) => rows.map((row) => ({ ...row, amount: Number(row.amount) }))),
  ]);

  const storeRows = (stores ?? []) as { id: string | number; store_name: string }[];
  const storeNames = new Map(storeRows.map((row) => [String(row.id), row.store_name]));
  const activeStoreName = storeNames.get(String(storeId)) ?? "Your store";

  const productList = products;
  const salesList = mapTransactionRows([...recentSales, ...openOlderSales]);

  // Same product name can exist in several stores: label rows by store in the
  // combined view so alerts and top products stay unambiguous.
  const labelled = view === "all";
  const withStoreLabel = (name: string, id: string | number | null) =>
    labelled && id != null && storeNames.has(String(id))
      ? `${name} · ${storeNames.get(String(id))}`
      : name;

  const metrics = computeSellerDashboardMetrics(
    productList.map((product) => ({
      ...product,
      name: withStoreLabel(product.name, product.store_id),
    })),
    salesList.map((sale) => ({
      ...sale,
      items: sale.items.map((item) => ({
        ...item,
        product_name: item.product_name
          ? withStoreLabel(item.product_name, sale.store_id)
          : item.product_name,
      })),
    })),
    expensesResult,
  );

  const breakdown: StoreBreakdownRow[] =
    view === "all"
      ? storeRows.map((row) => ({
          storeId: row.id,
          storeName: row.store_name,
          metrics: computeSellerDashboardMetrics(
            productList.filter((p) => String(p.store_id) === String(row.id)),
            salesList.filter((s) => String(s.store_id) === String(row.id)),
            expensesResult.filter((e) => String(e.store_id) === String(row.id)),
          ),
        }))
      : [];

  return (
    <SellerDashboard
      storeId={storeId}
      storeName={activeStoreName}
      metrics={metrics}
      view={view}
      canViewAll={canViewAll}
      breakdown={breakdown}
    />
  );
}
