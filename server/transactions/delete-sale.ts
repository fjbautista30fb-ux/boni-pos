"use server";

import { cookies } from "next/headers";

import { getSellerStoreId } from "@/lib/auth/session";
import type { DeleteSaleResult } from "@/server/transactions/types";
import { createClient } from "@/utils/supabase/server";

/**
 * Restores stock and removes the sale in one database transaction
 * (delete_sale, see sql/atomic-writes.sql).
 */
export async function deleteSale(input: {
  storeId: string | number;
  transactionId: string | number;
}): Promise<DeleteSaleResult> {
  const sellerStore = await getSellerStoreId();
  if (!sellerStore.ok) {
    return { success: false, error: sellerStore.error };
  }

  const storeId = sellerStore.storeId;

  if (String(input.storeId) !== String(storeId)) {
    return { success: false, error: "Store mismatch" };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data, error } = await supabase.rpc("delete_sale", {
    p_store_id: storeId,
    p_transaction_id: input.transactionId,
  });

  if (error || data == null) {
    return { success: false, error: error?.message ?? "Sale not found" };
  }

  return { success: true, data: { id: data } };
}
