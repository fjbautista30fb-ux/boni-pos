"use server";

import { cookies } from "next/headers";

import { cashCountFormSchema } from "@/components/form/cash-count-form-schema";
import { getSellerStoreId } from "@/lib/auth/session";
import {
  CASH_COUNT_SELECT,
  normalizeCashCount,
} from "@/lib/queries/cash-counts";
import type { CashCount } from "@/types/cash-count";
import { createClient } from "@/utils/supabase/server";

export type CashCountActionResult =
  | { success: true; data: CashCount }
  | { success: false; error: string };

/**
 * The expected drawer cash is worked out inside the record_cash_count
 * database function (sql/cash-count.sql), so the seller can't type it in.
 */
export async function createCashCount(input: {
  counted: number;
  note?: string;
  date: string;
}): Promise<CashCountActionResult> {
  const parsed = cashCountFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid cash count",
    };
  }

  const sellerStore = await getSellerStoreId();
  if (!sellerStore.ok) {
    return { success: false, error: sellerStore.error };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: id, error } = await supabase.rpc("record_cash_count", {
    p_store_id: sellerStore.storeId,
    p_counted: parsed.data.counted,
    p_date: parsed.data.date,
    p_note: parsed.data.note ?? null,
  });

  if (error || id == null) {
    return {
      success: false,
      error: error?.message ?? "Could not save the cash count",
    };
  }

  const { data, error: loadError } = await supabase
    .from("cash_count")
    .select(CASH_COUNT_SELECT)
    .eq("id", id)
    .single();

  if (loadError || !data) {
    return {
      success: false,
      error: `Cash count saved, but could not load it: ${loadError?.message ?? "not found"}`,
    };
  }

  return { success: true, data: normalizeCashCount(data as CashCount) };
}
