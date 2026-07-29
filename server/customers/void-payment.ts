"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { getSellerStoreId } from "@/lib/auth/session";
import { deriveSaleStatus } from "@/lib/customers/utang";
import type { VoidPaymentResult } from "@/server/customers/types";
import { createClient } from "@/utils/supabase/server";

const voidPaymentSchema = z.object({
  payment_id: z.union([z.string().min(1), z.number()]),
});

export async function voidPayment(input: {
  payment_id: string | number;
}): Promise<VoidPaymentResult> {
  const parsed = voidPaymentSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid payment id",
    };
  }

  const sellerStore = await getSellerStoreId();
  if (!sellerStore.ok) {
    return { success: false, error: sellerStore.error };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const storeId = sellerStore.storeId;
  const paymentId = parsed.data.payment_id;

  const { data: payment, error: paymentError } = await supabase
    .from("payments")
    .select("id, store_id, amount, customer_id")
    .eq("id", paymentId)
    .eq("store_id", storeId)
    .maybeSingle();

  if (paymentError || !payment) {
    return {
      success: false,
      error: paymentError?.message ?? "Payment not found",
    };
  }

  const { data: allocations, error: allocationsError } = await supabase
    .from("payment_allocation")
    .select("id, transaction_id, amount")
    .eq("payment_id", paymentId)
    .eq("store_id", storeId);

  if (allocationsError) {
    return { success: false, error: allocationsError.message };
  }

  if (!allocations || allocations.length === 0) {
    return {
      success: false,
      error:
        "This payment cannot be undone (no allocation records). Only payments recorded after undo support was added can be reversed.",
    };
  }

  for (const allocation of allocations) {
    const { data: sale, error: saleError } = await supabase
      .from("transaction")
      .select("id, total_amount, amount_paid")
      .eq("id", allocation.transaction_id)
      .eq("store_id", storeId)
      .maybeSingle();

    if (saleError || !sale) {
      return {
        success: false,
        error:
          saleError?.message ??
          `Could not load sale #${allocation.transaction_id} to undo payment`,
      };
    }

    const nextPaid = Math.max(
      0,
      Number(sale.amount_paid) - Number(allocation.amount),
    );
    const nextStatus = deriveSaleStatus(sale.total_amount, nextPaid);

    const { error: updateError } = await supabase
      .from("transaction")
      .update({
        amount_paid: nextPaid,
        payment_status: nextStatus,
      })
      .eq("id", sale.id)
      .eq("store_id", storeId);

    if (updateError) {
      return {
        success: false,
        error: `Could not restore sale #${sale.id}: ${updateError.message}`,
      };
    }
  }

  const { error: deleteAllocError } = await supabase
    .from("payment_allocation")
    .delete()
    .eq("payment_id", paymentId)
    .eq("store_id", storeId);

  if (deleteAllocError) {
    return {
      success: false,
      error: `Sales restored, but clearing allocations failed: ${deleteAllocError.message}`,
    };
  }

  const { error: deletePaymentError } = await supabase
    .from("payments")
    .delete()
    .eq("id", paymentId)
    .eq("store_id", storeId);

  if (deletePaymentError) {
    return {
      success: false,
      error: `Sales restored, but deleting payment failed: ${deletePaymentError.message}`,
    };
  }

  return {
    success: true,
    data: {
      id: payment.id,
      amount: Number(payment.amount),
    },
  };
}
