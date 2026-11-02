"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { getSellerStoreId } from "@/lib/auth/session";
import type { VoidPaymentResult } from "@/server/customers/types";
import { createClient } from "@/utils/supabase/server";

const voidPaymentSchema = z.object({
  payment_id: z.union([z.string().min(1), z.number()]),
});

/**
 * Undoes a customer payment: the sales it paid owe again, and the cash is
 * taken back as a dated "Payment Voided" entry. One database transaction
 * (void_payment, see sql/data-integrity.sql).
 */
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

  const { data: amount, error } = await supabase.rpc("void_payment", {
    p_store_id: sellerStore.storeId,
    p_payment_id: parsed.data.payment_id,
  });

  if (error || amount == null) {
    return {
      success: false,
      error: error?.message ?? "Payment not found",
    };
  }

  return {
    success: true,
    data: { id: parsed.data.payment_id, amount: Number(amount) },
  };
}
