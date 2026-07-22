import type { Expense } from "@/types/expense";

export const EXPENSE_SELECT =
  "id, store_id, amount, note, expense_date, created_at";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function queryExpenses(
  supabase: any,
  storeId: string | number,
): Promise<Expense[]> {
  const { data, error } = await supabase
    .from("expense")
    .select(EXPENSE_SELECT)
    .eq("store_id", storeId)
    .order("expense_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as Expense[]).map((row) => ({
    ...row,
    amount: Number(row.amount),
  }));
}
