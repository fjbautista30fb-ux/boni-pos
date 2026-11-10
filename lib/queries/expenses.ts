import type { SupabaseClient } from "@supabase/supabase-js";
import { selectAll } from "@/lib/queries/paginate";
import type { Expense } from "@/types/expense";

export const EXPENSE_SELECT =
  "id, store_id, amount, note, expense_date, created_at";

export async function queryExpenses(
  supabase: SupabaseClient,
  storeId: string | number | (string | number)[],
): Promise<Expense[]> {
  const rows = await selectAll<Expense>(() => {
    const base = supabase.from("expense").select(EXPENSE_SELECT);
    return (
      Array.isArray(storeId)
        ? base.in("store_id", storeId)
        : base.eq("store_id", storeId)
    )
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false });
  });

  return rows.map((row) => ({
    ...row,
    amount: Number(row.amount),
  }));
}
