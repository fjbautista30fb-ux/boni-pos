"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { getSellerStoreId } from "@/lib/auth/session";
import {
  deriveSaleStatus,
  saleRemaining,
  sumCustomerUtang,
} from "@/lib/customers/utang";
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
  const storeId = sellerStore.storeId;
  const customerId = parsed.data.customer_id;

  const { data: customer, error: customerError } = await supabase
    .from("customer")
    .select("id, store_id")
    .eq("id", customerId)
    .eq("store_id", storeId)
    .maybeSingle();

  if (customerError || !customer) {
    return {
      success: false,
      error: customerError?.message ?? "Customer not found",
    };
  }

  const { data: openSales, error: salesError } = await supabase
    .from("transaction")
    .select("id, total_amount, amount_paid, created_at")
    .eq("store_id", storeId)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: true });

  if (salesError) {
    return { success: false, error: salesError.message };
  }

  const unpaid = (openSales ?? []).filter(
    (sale) => saleRemaining(sale.total_amount, sale.amount_paid) > 0,
  );

  const totalOwed = sumCustomerUtang(unpaid);

  if (totalOwed <= 0) {
    return { success: false, error: "This customer has no outstanding utang" };
  }

  const appliedAmount = Math.min(parsed.data.amount, totalOwed);

  if (appliedAmount <= 0) {
    return { success: false, error: "Payment amount must be greater than 0" };
  }

  const { data: payment, error: paymentError } = await supabase
    .from("payments")
    .insert({
      customer_id: customerId,
      store_id: storeId,
      amount: appliedAmount,
    })
    .select(CUSTOMER_PAYMENT_SELECT)
    .single();

  if (paymentError || !payment) {
    return {
      success: false,
      error: paymentError?.message ?? "Could not record payment",
    };
  }

  let remainingPayment = appliedAmount;
  const allocations: {
    payment_id: string | number;
    transaction_id: string | number;
    store_id: string | number;
    amount: number;
  }[] = [];

  for (const sale of unpaid) {
    if (remainingPayment <= 0) break;

    const owed = saleRemaining(sale.total_amount, sale.amount_paid);
    if (owed <= 0) continue;

    const chunk = Math.min(remainingPayment, owed);
    const nextPaid = Number(sale.amount_paid) + chunk;
    const nextStatus = deriveSaleStatus(sale.total_amount, nextPaid);

    const { error: updateError } = await supabase
      .from("transaction")
      .update({
        amount_paid: nextPaid,
        payment_status: nextStatus,
      })
      .eq("id", sale.id)
      .eq("store_id", storeId)
      .eq("customer_id", customerId);

    if (updateError) {
      return {
        success: false,
        error: `Payment recorded, but updating sale #${sale.id} failed: ${updateError.message}`,
      };
    }

    allocations.push({
      payment_id: payment.id,
      transaction_id: sale.id,
      store_id: storeId,
      amount: chunk,
    });

    remainingPayment -= chunk;
  }

  if (allocations.length > 0) {
    const { error: allocationError } = await supabase
      .from("payment_allocation")
      .insert(allocations);

    if (allocationError) {
      return {
        success: false,
        error: `Payment applied, but allocation log failed: ${allocationError.message}`,
      };
    }
  }

  return {
    success: true,
    data: {
      payment: { ...payment, can_undo: true },
      applied: appliedAmount,
      remainingOwed: Math.max(0, totalOwed - appliedAmount),
    },
  };
}
