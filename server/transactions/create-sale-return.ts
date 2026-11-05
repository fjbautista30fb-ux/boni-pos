"use server";

import { cookies } from "next/headers";

import { getSellerStoreId } from "@/lib/auth/session";
import type { CreateSaleReturnResult } from "@/server/transactions/types";
import { createClient } from "@/utils/supabase/server";

/**
 * Takes items of a sale back: stock, the sale totals, the customer's utang
 * and any cash refund are all handled in one database transaction
 * (create_sale_return, see sql/sale-returns.sql).
 */
export async function createSaleReturn(input: {
  storeId: string | number;
  transactionId: string | number;
  items: { productId: string | number; quantity: number }[];
  note?: string;
}): Promise<CreateSaleReturnResult> {
  const sellerStore = await getSellerStoreId();
  if (!sellerStore.ok) {
    return { success: false, error: sellerStore.error };
  }

  const storeId = sellerStore.storeId;

  if (String(input.storeId) !== String(storeId)) {
    return { success: false, error: "Store mismatch" };
  }

  const items = input.items.filter((item) => item.quantity > 0);
  if (items.length === 0) {
    return { success: false, error: "Select at least one item to return" };
  }

  for (const item of items) {
    if (!Number.isInteger(item.quantity)) {
      return { success: false, error: "Return quantity must be a whole number" };
    }
  }

  const note = input.note?.trim().slice(0, 500);

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data, error } = await supabase.rpc("create_sale_return", {
    p_store_id: storeId,
    p_transaction_id: input.transactionId,
    p_items: items.map((item) => ({
      product_id: item.productId,
      quantity: item.quantity,
    })),
    p_note: note || null,
  });

  if (error || data == null) {
    return {
      success: false,
      error: error?.message ?? "Could not record the return",
    };
  }

  return { success: true, data: { id: data } };
}
