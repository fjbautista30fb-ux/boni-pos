import { requireSellerStoreId } from "@/lib/auth/session";
import { queryCustomers } from "@/lib/queries/customers";
import { queryActiveProducts } from "@/lib/queries/products";
import { selectAll } from "@/lib/queries/paginate";
import {
  mapTransactionRows,
  TRANSACTION_WITH_ITEMS_SELECT,
  type TransactionRow,
} from "@/lib/queries/transaction-mappers";
import { PosPage } from "@/components/pos/pos-page";
import type { Customer } from "@/types/customer";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page() {
  const storeId = await requireSellerStoreId();
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const [products, transactions, customers] = await Promise.all([
    queryActiveProducts(supabase, storeId),
    selectAll<TransactionRow>(() =>
      supabase
        .from("transaction")
        .select(TRANSACTION_WITH_ITEMS_SELECT)
        .eq("store_id", storeId)
        .order("created_at", { ascending: false }),
    ),
    queryCustomers(supabase, storeId).catch(() => [] as Customer[]),
  ]);

  return (
    <PosPage
      storeId={storeId}
      initialProducts={products}
      initialTransactions={mapTransactionRows(transactions)}
      initialCustomers={customers}
    />
  );
}
