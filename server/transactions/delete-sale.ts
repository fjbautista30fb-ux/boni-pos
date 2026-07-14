"use server";

import { cookies } from "next/headers";

import { getSellerStoreId } from "@/lib/auth/session";
import type { DeleteSaleResult } from "@/server/transactions/types";
import { createClient } from "@/utils/supabase/server";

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

  const { data: transaction, error: transactionError } = await supabase
    .from("transaction")
    .select("id, store_id")
    .eq("id", input.transactionId)
    .eq("store_id", storeId)
    .single();

  if (transactionError || !transaction) {
    return {
      success: false,
      error: transactionError?.message ?? "Sale not found",
    };
  }

  const { data: items, error: itemsError } = await supabase
    .from("transaction_item")
    .select("id, product_id, quantity")
    .eq("transaction_id", transaction.id);

  if (itemsError) {
    return { success: false, error: itemsError.message };
  }

  for (const item of items ?? []) {
    if (item.product_id == null) continue;

    const qty = Number(item.quantity);
    if (!Number.isFinite(qty) || qty <= 0) continue;

    const { data: product, error: productError } = await supabase
      .from("product")
      .select("id, stock_qty")
      .eq("id", item.product_id)
      .eq("store_id", storeId)
      .single();

    if (productError || !product) {
      return {
        success: false,
        error: productError?.message ?? "Could not load product stock",
      };
    }

    const nextQty = Number(product.stock_qty) + qty;

    const { error: stockError } = await supabase
      .from("product")
      .update({ stock_qty: nextQty })
      .eq("id", item.product_id)
      .eq("store_id", storeId);

    if (stockError) {
      return { success: false, error: stockError.message };
    }
  }

  const { error: deleteItemsError } = await supabase
    .from("transaction_item")
    .delete()
    .eq("transaction_id", transaction.id);

  if (deleteItemsError) {
    return { success: false, error: deleteItemsError.message };
  }

  const { error: deleteTransactionError } = await supabase
    .from("transaction")
    .delete()
    .eq("id", transaction.id)
    .eq("store_id", storeId);

  if (deleteTransactionError) {
    return { success: false, error: deleteTransactionError.message };
  }

  return { success: true, data: { id: transaction.id } };
}
