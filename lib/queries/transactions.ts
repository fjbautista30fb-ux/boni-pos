import { createClient } from "@/utils/supabase/client";
import { selectAll } from "@/lib/queries/paginate";
import {
  mapTransactionRows,
  TRANSACTION_WITH_ITEMS_SELECT,
  type TransactionRow,
} from "@/lib/queries/transaction-mappers";
import type { TransactionWithItems } from "@/types/transaction";

export function transactionsQueryKey(storeId: string | number) {
  return ["transactions", storeId] as const;
}

export async function fetchStoreTransactions(
  storeId: string | number,
): Promise<TransactionWithItems[]> {
  const supabase = createClient();
  const rows = await selectAll<TransactionRow>(() =>
    supabase
      .from("transaction")
      .select(TRANSACTION_WITH_ITEMS_SELECT)
      .eq("store_id", storeId)
      .order("created_at", { ascending: false }),
  );

  return mapTransactionRows(rows);
}
