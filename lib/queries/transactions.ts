import { createClient } from "@/utils/supabase/client";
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
  const { data, error } = await supabase
    .from("transaction")
    .select(TRANSACTION_WITH_ITEMS_SELECT)
    .eq("store_id", storeId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return mapTransactionRows(data as TransactionRow[] | null);
}
