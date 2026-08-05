"use server";

import { cookies } from "next/headers";

import { getSellerStoreId } from "@/lib/auth/session";
import type { CreateSaleResult } from "@/server/transactions/types";
import type { PaymentMode, PaymentStatus } from "@/types/transaction";
import { createClient } from "@/utils/supabase/server";

export type SaleItemInput = {
  productId: string | number;
  quantity: number;
  price: number;
};

function derivePaymentStatus(
  amountPaid: number,
  totalAmount: number,
): PaymentStatus {
  if (amountPaid <= 0) return "Unpaid";
  if (amountPaid < totalAmount) return "Partial";
  return "Paid";
}

function isValidPaymentCombo(
  amountPaid: number,
  totalAmount: number,
  paymentMode: PaymentMode,
): boolean {
  if (amountPaid === 0) return paymentMode === "Credit";
  if (amountPaid > 0 && amountPaid < totalAmount) {
    return paymentMode === "Cash" || paymentMode === "Online";
  }
  if (amountPaid >= totalAmount) {
    return paymentMode === "Cash" || paymentMode === "Online";
  }
  return false;
}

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

  const totalAmount = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  if (!isValidPaymentCombo(amountPaid, totalAmount, paymentMode)) {
    return {
      success: false,
      error: "Payment mode does not match amount paid",
    };
  }

  const paymentStatus = derivePaymentStatus(amountPaid, totalAmount);
  const hasCustomer =
    input.customerId !== null &&
    input.customerId !== undefined &&
    input.customerId !== "";

  if (paymentStatus !== "Paid" && !hasCustomer) {
    return {
      success: false,
      error: "Select a customer for utang or partial payment",
    };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  let customerId: string | number | null = null;

  if (hasCustomer) {
    const { data: customer, error: customerError } = await supabase
      .from("customer")
      .select("id")
      .eq("id", input.customerId)
      .eq("store_id", storeId)
      .maybeSingle();

    if (customerError || !customer) {
      return {
        success: false,
        error: customerError?.message ?? "Customer not found",
      };
    }

    customerId = customer.id;
  }

  const productIds = [...new Set(items.map((item) => item.productId))];

  const { data: products, error: productsError } = await supabase
    .from("product")
    .select("id, cost, stock_qty")
    .eq("store_id", storeId)
    .in("id", productIds);

  if (productsError || !products) {
    return {
      success: false,
      error: productsError?.message ?? "Could not load products",
    };
  }

  const productById = new Map(
    products.map((product) => [String(product.id), product]),
  );

  for (const item of items) {
    if (!productById.has(String(item.productId))) {
      return { success: false, error: "Product not found in store" };
    }
  }

  const totalCost = items.reduce((sum, item) => {
    const product = productById.get(String(item.productId))!;
    return sum + Number(product.cost) * item.quantity;
  }, 0);

  const { data: transaction, error: transactionError } = await supabase
    .from("transaction")
    .insert({
      store_id: storeId,
      customer_id: customerId,
      total_amount: totalAmount,
      total_cost: totalCost,
      amount_paid: amountPaid,
      payment_mode: paymentMode,
      payment_status: paymentStatus,
    })
    .select("id")
    .single();

  if (transactionError || !transaction) {
    return {
      success: false,
      error: transactionError?.message ?? "Could not create transaction",
    };
  }

  const transactionId = transaction.id;

  const { error: itemsError } = await supabase.from("transaction_item").insert(
    items.map((item) => ({
      transaction_id: transactionId,
      product_id: item.productId,
      quantity: item.quantity,
      price: item.price,
    })),
  );

  if (itemsError) {
    return { success: false, error: itemsError.message };
  }

  for (const item of items) {
    const product = productById.get(String(item.productId))!;
    const nextQty = Math.max(0, Number(product.stock_qty) - item.quantity);

    const { error: stockError } = await supabase
      .from("product")
      .update({ stock_qty: nextQty })
      .eq("id", item.productId)
      .eq("store_id", storeId);

    if (stockError) {
      return { success: false, error: stockError.message };
    }

    productById.set(String(item.productId), {
      ...product,
      stock_qty: nextQty,
    });
  }

  if (
    paymentMode === "Cash" &&
    (paymentStatus === "Paid" || paymentStatus === "Partial") &&
    amountPaid > 0
  ) {
    const cashIn = Math.min(amountPaid, totalAmount);

    const { error: cashError } = await supabase.from("cash_transaction").insert({
      store_id: storeId,
      type: "sale",
      direction: "IN",
      amount: cashIn,
      date: new Date().toISOString().slice(0, 10),
      note: `POS sale #${transactionId}`,
    });

    if (cashError) {
      return { success: false, error: cashError.message };
    }
  }

  return { success: true, data: { id: transactionId } };
}
