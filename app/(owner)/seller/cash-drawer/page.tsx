import { CashDrawerPage } from "@/components/cash-drawer/cash-drawer-page";
import { requireSellerStoreId } from "@/lib/auth/session";
import { queryCashTransactions } from "@/lib/queries/cash-transactions";
import { queryRecentCashCounts } from "@/lib/queries/cash-counts";
import type { CashCount } from "@/types/cash-count";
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

  return (
    <CashDrawerPage initialTransactions={transactions} initialCounts={counts} />
  );
}
