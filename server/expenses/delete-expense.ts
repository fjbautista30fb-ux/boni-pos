"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { getSellerStoreId } from "@/lib/auth/session";
import type { ExpenseDeleteResult } from "@/server/expenses/types";
import { createClient } from "@/utils/supabase/server";

const deleteExpenseSchema = z.object({
  id: z.union([z.string().min(1), z.number()]),
});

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

  const { error } = await supabase
    .from("expense")
    .delete()
    .eq("id", parsed.data.id)
    .eq("store_id", sellerStore.storeId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data: { id: parsed.data.id } };
}
