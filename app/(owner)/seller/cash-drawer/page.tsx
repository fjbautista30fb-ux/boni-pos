import { CashDrawerPage } from "@/components/cash-drawer/cash-drawer-page";
import { requireSellerStoreId } from "@/lib/auth/session";
import { queryCashTransactions } from "@/lib/queries/cash-transactions";
import { queryRecentCashCounts } from "@/lib/queries/cash-counts";
import { queryRecentCashShifts } from "@/lib/queries/cash-shifts";
import type { CashCount } from "@/types/cash-count";
import type { CashShift } from "@/types/cash-shift";
import type { CashTransaction } from "@/types/cash-transaction";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page() {
  const storeId = await requireSellerStoreId();
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  let transactions: CashTransaction[] = [];
  try {
    transactions = await queryCashTransactions(supabase, storeId);
  } catch {
    transactions = [];
  }

  let counts: CashCount[] = [];
  try {
    counts = await queryRecentCashCounts(supabase, storeId);
  } catch {
    counts = [];
  }

  let shifts: CashShift[] = [];
  try {
    shifts = await queryRecentCashShifts(supabase, storeId);
  } catch {
    shifts = [];
  }

  return (
    <CashDrawerPage
      initialTransactions={transactions}
      initialCounts={counts}
      initialShifts={shifts}
    />
  );
}
