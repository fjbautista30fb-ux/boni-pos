import { selectAll } from "@/lib/queries/paginate";
import type { CashTransaction } from "@/types/cash-transaction";

export const CASH_TRANSACTION_SELECT =
  "ct_id, date, type, direction, amount, store_id, note, created_at";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function queryCashTransactions(
  supabase: any,
  storeId: string | number,
): Promise<CashTransaction[]> {
  const rows = await selectAll<CashTransaction>(
    () =>
      supabase
        .from("cash_transaction")
        .select(CASH_TRANSACTION_SELECT)
        .eq("store_id", storeId)
        .order("date", { ascending: false })
        .order("created_at", { ascending: false }),
    "ct_id",
  );

  return rows.map((row) => ({
    ...row,
    amount: Number(row.amount),
  }));
}
