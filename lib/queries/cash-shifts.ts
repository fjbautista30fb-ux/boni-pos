import type { CashShift } from "@/types/cash-shift";

export const CASH_SHIFT_SELECT =
  "id, store_id, opened_at, opened_by_name, opening_counted, opening_expected, opening_note, closed_at, closed_by_name, closing_counted, closing_expected, closing_note";

export function normalizeCashShift(row: CashShift): CashShift {
  return {
    ...row,
    opening_counted: Number(row.opening_counted),
    opening_expected: Number(row.opening_expected),
    closing_counted:
      row.closing_counted == null ? null : Number(row.closing_counted),
    closing_expected:
      row.closing_expected == null ? null : Number(row.closing_expected),
  };
}

/** The open shift (if any) plus the most recent shifts, newest first. */
export async function queryRecentCashShifts(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  storeId: string | number,
  limit = 6,
): Promise<CashShift[]> {
  const { data, error } = await supabase
    .from("cash_shift")
    .select(CASH_SHIFT_SELECT)
    .eq("store_id", storeId)
    .order("opened_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return ((data ?? []) as CashShift[]).map(normalizeCashShift);
}
