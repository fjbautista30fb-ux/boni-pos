"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { getSellerStoreId } from "@/lib/auth/session";
import {
  CASH_SHIFT_SELECT,
  normalizeCashShift,
} from "@/lib/queries/cash-shifts";
import type { CashShift } from "@/types/cash-shift";
import { createClient } from "@/utils/supabase/server";

export type CashShiftActionResult =
  | { success: true; data: CashShift }
  | { success: false; error: string };

const inputSchema = z.object({
  counted: z
    .number({ error: "Enter the counted amount" })
    .min(0, "Counted cash cannot be negative"),
  note: z.string().trim().max(500, "Note is too long").optional(),
});

async function runShiftAction(
  rpcName: "open_cash_shift" | "close_cash_shift",
  input: { counted: number; note?: string },
): Promise<CashShiftActionResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const sellerStore = await getSellerStoreId();
  if (!sellerStore.ok) {
    return { success: false, error: sellerStore.error };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: id, error } = await supabase.rpc(rpcName, {
    p_store_id: sellerStore.storeId,
    p_counted: parsed.data.counted,
    p_note: parsed.data.note ?? null,
  });

  if (error || id == null) {
    return {
      success: false,
      error: error?.message ?? "Could not save the shift",
    };
  }

  const { data, error: loadError } = await supabase
    .from("cash_shift")
    .select(CASH_SHIFT_SELECT)
    .eq("id", id)
    .single();

  if (loadError || !data) {
    return {
      success: false,
      error: `Shift saved, but could not load it: ${loadError?.message ?? "not found"}`,
    };
  }

  return { success: true, data: normalizeCashShift(data as CashShift) };
}

/** Opens a shift with the counted drawer cash. See sql/cash-shift.sql. */
export async function openCashShift(input: {
  counted: number;
  note?: string;
}): Promise<CashShiftActionResult> {
  return runShiftAction("open_cash_shift", input);
}

/** Closes the open shift with the counted drawer cash. */
export async function closeCashShift(input: {
  counted: number;
  note?: string;
}): Promise<CashShiftActionResult> {
  return runShiftAction("close_cash_shift", input);
}
