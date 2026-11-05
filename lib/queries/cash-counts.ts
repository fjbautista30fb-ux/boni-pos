import type { CashCount } from "@/types/cash-count";

export const CASH_COUNT_SELECT =
  "id, store_id, date, expected, counted, difference, note, created_at";

export function normalizeCashCount(row: CashCount): CashCount {
  return {
    ...row,
    expected: Number(row.expected),
    counted: Number(row.counted),
    difference: Number(row.difference),
  };
}

/** Most recent counts for a store, newest first. */
export async function queryRecentCashCounts(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  storeId: string | number,
  limit = 5,
): Promise<CashCount[]> {
  const { data, error } = await supabase
    .from("cash_count")
    .select(CASH_COUNT_SELECT)
    .eq("store_id", storeId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return ((data ?? []) as CashCount[]).map(normalizeCashCount);
}
