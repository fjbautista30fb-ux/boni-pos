"use server";

import { cookies } from "next/headers";

import { cashMovementFormSchema } from "@/components/form/cash-movement-form-schema";
import { getSellerStoreId } from "@/lib/auth/session";
import { CASH_TRANSACTION_SELECT } from "@/lib/queries/cash-transactions";
import type { CashMovementActionResult } from "@/server/cash-transaction/types";
import type {
  CashTransaction,
  CashTransactionDirection,
  CashTransactionType,
} from "@/types/cash-transaction";
import { createClient } from "@/utils/supabase/server";

export async function createCashMovement(input: {
  mode: "in" | "out";
  amount: number;
  note?: string;
  date: string;
}): Promise<CashMovementActionResult> {
  const parsed = cashMovementFormSchema.safeParse({
    amount: input.amount,
    note: input.note,
    date: input.date,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid cash movement data",
    };
  }

  if (input.mode !== "in" && input.mode !== "out") {
    return { success: false, error: "Invalid cash movement mode" };
  }

  const sellerStore = await getSellerStoreId();
  if (!sellerStore.ok) {
    return { success: false, error: sellerStore.error };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const type: CashTransactionType =
    input.mode === "in" ? "transfer_from_vault" : "transfer_to_vault";
  const direction: CashTransactionDirection =
    input.mode === "in" ? "IN" : "OUT";

  const note =
    parsed.data.note && parsed.data.note.length > 0
      ? parsed.data.note
      : null;

  const { data, error } = await supabase
    .from("cash_transaction")
    .insert({
      store_id: sellerStore.storeId,
      type,
      direction,
      amount: parsed.data.amount,
      date: parsed.data.date,
      note,
    })
    .select(CASH_TRANSACTION_SELECT)
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Could not record cash movement",
    };
  }

  const row = data as CashTransaction;

  return {
    success: true,
    data: {
      ...row,
      amount: Number(row.amount),
    },
  };
}
