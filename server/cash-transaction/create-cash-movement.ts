"use server";

import { cookies } from "next/headers";

import {
  cashMovementCounterpartySchema,
  cashMovementFormSchema,
} from "@/components/form/cash-movement-form-schema";
import { getSellerStoreId } from "@/lib/auth/session";
import { CASH_TRANSACTION_SELECT } from "@/lib/queries/cash-transactions";
import type { CashMovementActionResult } from "@/server/cash-transaction/types";
import type {
  CashTransaction,
  CashTransactionDirection,
  CashTransactionType,
} from "@/types/cash-transaction";
import { createClient } from "@/utils/supabase/server";

function resolveDrawerMovement(
  mode: "in" | "out",
  counterparty: "hand" | "vault",
): { type: CashTransactionType; direction: CashTransactionDirection } {
  if (mode === "in") {
    return counterparty === "hand"
      ? { type: "opening_cash", direction: "IN" }
      : { type: "transfer_from_vault", direction: "IN" };
  }

  return counterparty === "hand"
    ? { type: "opening_cash", direction: "OUT" }
    : { type: "transfer_to_vault", direction: "OUT" };
}

function resolveVaultHandMovement(
  mode: "in" | "out",
): { type: CashTransactionType; direction: CashTransactionDirection } {
  return mode === "in"
    ? { type: "vault_deposit", direction: "IN" }
    : { type: "vault_withdrawal", direction: "OUT" };
}

export async function createCashMovement(input: {
  mode: "in" | "out";
  amount: number;
  note?: string;
  date: string;
  counterparty?: "hand" | "vault";
  location?: "drawer" | "vault";
}): Promise<CashMovementActionResult> {
  if (input.mode !== "in" && input.mode !== "out") {
    return { success: false, error: "Invalid cash movement mode" };
  }

  const location = input.location === "vault" ? "vault" : "drawer";

  const counterpartyParsed = cashMovementCounterpartySchema.safeParse(
    location === "vault"
      ? "hand"
      : (input.counterparty ?? "vault"),
  );
  if (!counterpartyParsed.success) {
    return { success: false, error: "Invalid cash movement counterparty" };
  }

  const parsed = cashMovementFormSchema.safeParse({
    amount: input.amount,
    note: input.note,
    date: input.date,
    counterparty: counterpartyParsed.data,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid cash movement data",
    };
  }

  const sellerStore = await getSellerStoreId();
  if (!sellerStore.ok) {
    return { success: false, error: sellerStore.error };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { type, direction } =
    location === "vault"
      ? resolveVaultHandMovement(input.mode)
      : resolveDrawerMovement(input.mode, parsed.data.counterparty);

  // Balance checks and the insert happen together in the record_cash_movement
  // database function (sql/record-cash-movement.sql), so two requests can't
  // both pass the check and overdraw the vault or drawer.
  const { data: id, error } = await supabase.rpc("record_cash_movement", {
    p_store_id: sellerStore.storeId,
    p_type: type,
    p_direction: direction,
    p_amount: parsed.data.amount,
    p_date: parsed.data.date,
    p_note: parsed.data.note ?? null,
  });

  if (error || id == null) {
    return {
      success: false,
      error: error?.message ?? "Could not record cash movement",
    };
  }

  const { data, error: loadError } = await supabase
    .from("cash_transaction")
    .select(CASH_TRANSACTION_SELECT)
    .eq("ct_id", id)
    .single();

  if (loadError || !data) {
    return {
      success: false,
      error: `Cash movement saved, but could not load it: ${loadError?.message ?? "not found"}`,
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
