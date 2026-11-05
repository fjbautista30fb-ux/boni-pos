import { cookies } from "next/headers";

import { DailySummaryView } from "@/components/reports/daily-summary-view";
import { APP_UTC_OFFSET, addDays } from "@/lib/app-time";
import { requireSellerStoreId } from "@/lib/auth/session";
import { computeCashBalances } from "@/lib/cash/compute-cash-balances";
import { computeDaySummary } from "@/lib/cash/compute-today-summary";
import { queryCashTransactions } from "@/lib/queries/cash-transactions";
import { normalizeCashCount, CASH_COUNT_SELECT } from "@/lib/queries/cash-counts";
import { CASH_SHIFT_SELECT, normalizeCashShift } from "@/lib/queries/cash-shifts";
import { queryCustomerListItems } from "@/lib/queries/customers";
import { EXPENSE_SELECT } from "@/lib/queries/expenses";
import { fetchAllPages } from "@/lib/queries/paginate";
import { queryActiveProducts } from "@/lib/queries/products";
import {
  mapTransactionRows,
  TRANSACTION_WITH_ITEMS_SELECT,
  type TransactionRow,
} from "@/lib/queries/transaction-mappers";
import { buildRestockList, summarizeRestock } from "@/lib/restock";
import { computeSalesReport } from "@/lib/reports/compute-report";
import type { DailySummary } from "@/lib/reports/daily-summary";
import { resolveSummaryDate } from "@/lib/reports/date-range";
import type { CashCount } from "@/types/cash-count";
import type { CashShift } from "@/types/cash-shift";
import type { CashTransaction } from "@/types/cash-transaction";
import type { CustomerListItem } from "@/types/customer";
import type { Expense } from "@/types/expense";
import type { Product } from "@/types/product";
import { createClient } from "@/utils/supabase/server";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const storeId = await requireSellerStoreId();
  const date = resolveSummaryDate((await searchParams).date);

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  // The day is a Philippine calendar day: [00:00, next 00:00) in +08:00.
  const start = `${date}T00:00:00${APP_UTC_OFFSET}`;
  const end = `${addDays(date, 1)}T00:00:00${APP_UTC_OFFSET}`;

  async function safe<T>(promise: PromiseLike<T>, fallback: T): Promise<T> {
    try {
      return await promise;
    } catch {
      return fallback;
    }
  }

  const [
    storeResult,
    sales,
    expenses,
    ledger,
    countsResult,
    shiftsResult,
    returnsResult,
    products,
    customers,
  ] = await Promise.all([
    supabase.from("store").select("store_name").eq("id", storeId).maybeSingle(),
    fetchAllPages<TransactionRow>(
      (from, to) =>
        supabase
          .from("transaction")
          .select(TRANSACTION_WITH_ITEMS_SELECT)
          .eq("store_id", storeId)
          .gte("created_at", start)
          .lt("created_at", end)
          .order("id", { ascending: true })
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
          .eq("store_id", storeId)
          .eq("expense_date", date)
          .order("id", { ascending: true })
          .range(from, to) as unknown as PromiseLike<{
          data: Expense[] | null;
          error: { message: string } | null;
        }>,
    ),
    safe<CashTransaction[]>(queryCashTransactions(supabase, storeId), []),
    supabase
      .from("cash_count")
      .select(CASH_COUNT_SELECT)
      .eq("store_id", storeId)
      .eq("date", date)
      .order("created_at", { ascending: true }),
    supabase
      .from("cash_shift")
      .select(CASH_SHIFT_SELECT)
      .eq("store_id", storeId)
      .gte("opened_at", start)
      .lt("opened_at", end)
      .order("opened_at", { ascending: true }),
    supabase
      .from("sale_return")
      .select("refund_value, cash_refund")
      .eq("store_id", storeId)
      .gte("created_at", start)
      .lt("created_at", end),
    safe<Product[]>(queryActiveProducts(supabase, storeId), []),
    safe<CustomerListItem[]>(queryCustomerListItems(supabase, storeId), []),
  ]);

  const report = computeSalesReport(
    mapTransactionRows(sales),
    expenses.map((row) => ({ ...row, amount: Number(row.amount) })),
    date,
    date,
  );

  const balances = computeCashBalances(ledger);
  const owing = customers.filter((customer) => customer.total_utang > 0);
  const returnRows = (returnsResult.data ?? []) as {
    refund_value: number;
    cash_refund: number;
  }[];

  const summary: DailySummary = {
    date,
    storeName:
      (storeResult.data as { store_name: string } | null)?.store_name ?? "Your store",
    report: report.summary,
    cash: computeDaySummary(ledger, date),
    drawerCash: balances.drawerCash,
    vaultCash: balances.vaultCash,
    returns: {
      count: returnRows.length,
      value: returnRows.reduce((sum, row) => sum + Number(row.refund_value), 0),
      cashRefunded: returnRows.reduce((sum, row) => sum + Number(row.cash_refund), 0),
    },
    counts: ((countsResult.data ?? []) as CashCount[]).map(normalizeCashCount),
    shifts: ((shiftsResult.data ?? []) as CashShift[]).map(normalizeCashShift),
    restock: summarizeRestock(buildRestockList(products)),
    utangOwed: owing.reduce((sum, customer) => sum + customer.total_utang, 0),
    utangCustomers: owing.length,
  };

  return <DailySummaryView summary={summary} />;
}
