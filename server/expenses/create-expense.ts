"use server";

import { cookies } from "next/headers";

import { expenseFormSchema } from "@/components/form/expense-form-schema";
import { getSellerStoreId } from "@/lib/auth/session";
import { EXPENSE_SELECT } from "@/lib/queries/expenses";
import type { ExpenseActionResult } from "@/server/expenses/types";
import type { Expense } from "@/types/expense";
import { createClient } from "@/utils/supabase/server";

/**
 * The expense and its cash-out entry are saved together by the
 * create_expense database function (sql/atomic-writes.sql).
 */
export async function createExpense(input: {
  amount: number;
  note?: string;
  expense_date: string;
}): Promise<ExpenseActionResult> {
  const parsed = expenseFormSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid expense data",
    };
  }

  const sellerStore = await getSellerStoreId();
  if (!sellerStore.ok) {
    return { success: false, error: sellerStore.error };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: id, error } = await supabase.rpc("create_expense", {
    p_store_id: sellerStore.storeId,
    p_amount: parsed.data.amount,
    p_note: parsed.data.note ?? null,
    p_date: parsed.data.expense_date,
  });

  if (error || id == null) {
    return {
      success: false,
      error: error?.message ?? "Could not create expense",
    };
  }

  const { data, error: loadError } = await supabase
    .from("expense")
    .select(EXPENSE_SELECT)
    .eq("id", id)
    .single();

  if (loadError || !data) {
    return {
      success: false,
      error: `Expense saved, but could not load it: ${loadError?.message ?? "not found"}`,
    };
  }

  const expense = data as Expense;

  return {
    success: true,
    data: { ...expense, amount: Number(expense.amount) },
  };
}
