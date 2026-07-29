import { SellerDashboard } from "@/components/dashboard/seller-dashboard";
import { requireSellerStoreId } from "@/lib/auth/session";
import { computeSellerDashboardMetrics } from "@/lib/dashboard/seller-metrics";
import { queryExpenses } from "@/lib/queries/expenses";
import {
  mapTransactionRows,
  TRANSACTION_WITH_ITEMS_SELECT,
  type TransactionRow,
} from "@/lib/queries/transaction-mappers";
import type { Expense } from "@/types/expense";
import type { Product } from "@/types/product";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page() {
  const storeId = await requireSellerStoreId();
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const [
    { data: store },
    { data: products },
    { data: transactions },
    expensesResult,
  ] = await Promise.all([
    supabase
      .from("store")
      .select("id, store_name")
      .eq("id", storeId)
      .maybeSingle(),
    supabase.from("product").select().eq("store_id", storeId).eq("is_active", true),
    supabase
      .from("transaction")
      .select(TRANSACTION_WITH_ITEMS_SELECT)
      .eq("store_id", storeId)
      .order("created_at", { ascending: false }),
    queryExpenses(supabase, storeId).catch(() => [] as Expense[]),
  ]);

  const storeName =
    (store as { store_name?: string } | null)?.store_name ?? "Your store";

  const metrics = computeSellerDashboardMetrics(
    (products ?? []) as Product[],
    mapTransactionRows(transactions as TransactionRow[] | null),
    expensesResult,
  );

  return (
    <SellerDashboard
      storeId={storeId}
      storeName={storeName}
      metrics={metrics}
    />
  );
}
