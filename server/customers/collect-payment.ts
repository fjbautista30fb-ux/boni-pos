"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { getSellerStoreId } from "@/lib/auth/session";
import { CUSTOMER_PAYMENT_SELECT } from "@/lib/queries/customers";
import type { CollectPaymentResult } from "@/server/customers/types";
import { createClient } from "@/utils/supabase/server";

const collectPaymentSchema = z.object({
  customer_id: z.union([z.string().min(1), z.number()]),
  amount: z
    .number()
    .positive("Amount must be greater than 0")
    .finite("Invalid amount"),
});

/**
 * Records the payment, applies it to the customer's oldest open sales and
 * writes the cash-in entry in one database transaction (collect_payment,
 * see sql/atomic-writes.sql).
 */
export async function collectPayment(input: {
  customer_id: string | number;
  amount: number;
}): Promise<CollectPaymentResult> {
  const parsed = collectPaymentSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid payment data",
    };
  }

  const sellerStore = await getSellerStoreId();
  if (!sellerStore.ok) {
    return { success: false, error: sellerStore.error };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: result, error } = await supabase.rpc("collect_payment", {
    p_store_id: sellerStore.storeId,
    p_customer_id: parsed.data.customer_id,
    p_amount: parsed.data.amount,
  });

  if (error || !result) {
    return {
      success: false,
      error: error?.message ?? "Could not record payment",
    };
  }

  const { data: payment, error: paymentError } = await supabase
    .from("payments")
    .select(CUSTOMER_PAYMENT_SELECT)
    .eq("id", result.payment_id)
    .single();

  if (paymentError || !payment) {
    return {
      success: false,
      error: `Payment recorded, but could not load it: ${paymentError?.message ?? "not found"}`,
    };
  }

  return {
    success: true,
    data: {
      payment: { ...payment, can_undo: true },
      applied: Number(result.applied),
      remainingOwed: Number(result.remaining_owed),
    },
  };
}
