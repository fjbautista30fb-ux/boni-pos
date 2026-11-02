"use server";

import { cookies } from "next/headers";

import { getSellerStoreId } from "@/lib/auth/session";
import type { CreateSaleResult } from "@/server/transactions/types";
import type { PaymentMode } from "@/types/transaction";
import { createClient } from "@/utils/supabase/server";

export type SaleItemInput = {
  productId: string | number;
  quantity: number;
  price: number;
};

/**
 * The whole sale (transaction, items, stock, cash entry) is saved by the
 * create_sale database function in one transaction: it fully succeeds or
 * nothing changes. See sql/atomic-writes.sql.
 */
export async function createSale(input: {
  storeId: string | number;
  amountPaid: number;
  paymentMode: PaymentMode;
  items: SaleItemInput[];
  customerId?: string | number | null;
}): Promise<CreateSaleResult> {
  const { amountPaid, paymentMode, items } = input;

  const sellerStore = await getSellerStoreId();
  if (!sellerStore.ok) {
    return { success: false, error: sellerStore.error };
  }

  const storeId = sellerStore.storeId;

  if (String(input.storeId) !== String(storeId)) {
    return { success: false, error: "Store mismatch" };
  }

  if (!items.length) {
    return { success: false, error: "Cart is empty" };
  }

  if (!Number.isFinite(amountPaid) || amountPaid < 0) {
    return { success: false, error: "Invalid amount paid" };
  }

  for (const item of items) {
    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
      return { success: false, error: "Invalid item quantity" };
    }
    if (!Number.isFinite(item.price) || item.price < 0) {
      return { success: false, error: "Invalid item price" };
    }
  }

  const hasCustomer =
    input.customerId !== null &&
    input.customerId !== undefined &&
    input.customerId !== "";

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data, error } = await supabase.rpc("create_sale", {
    p_store_id: storeId,
    p_customer_id: hasCustomer ? input.customerId : null,
    p_amount_paid: amountPaid,
    p_payment_mode: paymentMode,
    p_items: items.map((item) => ({
      product_id: item.productId,
      quantity: item.quantity,
      price: item.price,
    })),
  });

  if (error || data == null) {
    return {
      success: false,
      error: error?.message ?? "Could not create transaction",
    };
  }

  return { success: true, data: { id: data } };
}
