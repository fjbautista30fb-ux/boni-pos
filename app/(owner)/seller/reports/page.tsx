import { cookies } from "next/headers";

import { SalesReportView } from "@/components/reports/sales-report-view";
import { APP_UTC_OFFSET, addDays } from "@/lib/app-time";
import { requireSellerStoreId } from "@/lib/auth/session";
import { EXPENSE_SELECT } from "@/lib/queries/expenses";
import { fetchAllPages } from "@/lib/queries/paginate";
import {
  mapTransactionRows,
  TRANSACTION_WITH_ITEMS_SELECT,
  type TransactionRow,
} from "@/lib/queries/transaction-mappers";
import { computeSalesReport } from "@/lib/reports/compute-report";
import { resolveReportRange } from "@/lib/reports/date-range";
import type { Expense } from "@/types/expense";
import { createClient } from "@/utils/supabase/server";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  const storeId = await requireSellerStoreId();
  const range = resolveReportRange(await searchParams);

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  // Sales are bucketed by Philippine calendar day, so the window is
  // [from 00:00, day after `to` 00:00) in +08:00.
  const start = `${range.from}T00:00:00${APP_UTC_OFFSET}`;
  const end = `${addDays(range.to, 1)}T00:00:00${APP_UTC_OFFSET}`;

  const [{ data: store }, sales, expenses] = await Promise.all([
    supabase
      .from("store")
      .select("store_name")
      .eq("id", storeId)
      .maybeSingle(),
    fetchAllPages<TransactionRow>(
      (from, to) =>
        supabase
          .from("transaction")
          .select(TRANSACTION_WITH_ITEMS_SELECT)
          .eq("store_id", storeId)
          .gte("created_at", start)
          .lt("created_at", end)
          .order("created_at", { ascending: true })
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
          .gte("expense_date", range.from)
          .lte("expense_date", range.to)
          .order("id", { ascending: true })
          .range(from, to) as unknown as PromiseLike<{
          data: Expense[] | null;
          error: { message: string } | null;
        }>,
    ),
  ]);

  const report = computeSalesReport(
    mapTransactionRows(sales),
    expenses,
    range.from,
    range.to,
  );

  return (
    <SalesReportView
      storeName={(store as { store_name: string } | null)?.store_name ?? "Your store"}
      range={range}
      report={report}
    />
  );
}
