"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { getSellerStoreId } from "@/lib/auth/session";
import type { ExpenseDeleteResult } from "@/server/expenses/types";
import { createClient } from "@/utils/supabase/server";

const deleteExpenseSchema = z.object({
  id: z.union([z.string().min(1), z.number()]),
});

/**
 * Removes the expense and puts its cash back in the drawer (as a dated
 * "Expense Voided" entry) in one database transaction (delete_expense,
 * see sql/data-integrity.sql).
 */
export async function deleteExpense(input: {
  id: string | number;
}): Promise<ExpenseDeleteResult> {
  const parsed = deleteExpenseSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid expense id",
    };
  }

  const sellerStore = await getSellerStoreId();
  if (!sellerStore.ok) {
    return { success: false, error: sellerStore.error };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data, error } = await supabase.rpc("delete_expense", {
    p_store_id: sellerStore.storeId,
    p_id: parsed.data.id,
  });

  if (error || data == null) {
    return { success: false, error: error?.message ?? "Expense not found" };
  }

  return { success: true, data: { id: data } };
}
