import { requireSellerStoreId } from "@/lib/auth/session";
import { queryCustomers } from "@/lib/queries/customers";
import {
  mapTransactionRows,
  TRANSACTION_WITH_ITEMS_SELECT,
  type TransactionRow,
} from "@/lib/queries/transaction-mappers";
import { PosPage } from "@/components/pos/pos-page";
import type { Customer } from "@/types/customer";
import type { Product } from "@/types/product";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page() {
  const storeId = await requireSellerStoreId();
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const [{ data: product }, { data: transactions }, customers] =
    await Promise.all([
      supabase.from("product").select().eq("store_id", storeId).eq("is_active", true),
      supabase
        .from("transaction")
        .select(TRANSACTION_WITH_ITEMS_SELECT)
        .eq("store_id", storeId)
        .order("created_at", { ascending: false }),
      queryCustomers(supabase, storeId).catch(() => [] as Customer[]),
    ]);

  return (
    <PosPage
      storeId={storeId}
      initialProducts={(product ?? []) as Product[]}
      initialTransactions={mapTransactionRows(
        transactions as TransactionRow[] | null,
      )}
      initialCustomers={customers}
    />
  );
}
