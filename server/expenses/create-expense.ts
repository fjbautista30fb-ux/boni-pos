"use server";

import { cookies } from "next/headers";

import { expenseFormSchema } from "@/components/form/expense-form-schema";
import { getSellerStoreId } from "@/lib/auth/session";
import { EXPENSE_SELECT } from "@/lib/queries/expenses";
import type { ExpenseActionResult } from "@/server/expenses/types";
import type { Expense } from "@/types/expense";
import { createClient } from "@/utils/supabase/server";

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

  const note =
    parsed.data.note && parsed.data.note.length > 0
      ? parsed.data.note
      : null;

  const { data, error } = await supabase
    .from("expense")
    .insert({
      store_id: sellerStore.storeId,
      amount: parsed.data.amount,
      note,
      expense_date: parsed.data.expense_date,
    })
    .select(EXPENSE_SELECT)
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Could not create expense",
    };
  }

  const expense = data as Expense;
  const amount = Number(expense.amount);

  const { error: cashError } = await supabase.from("cash_transaction").insert({
    store_id: sellerStore.storeId,
    type: "expense",
    direction: "OUT",
    amount,
    date: parsed.data.expense_date,
    note: note ?? `Expense #${expense.id}`,
  });

  if (cashError) {
    return {
      success: false,
      error: `Expense saved, but cash ledger failed: ${cashError.message}`,
    };
  }

  return {
    success: true,
    data: {
      ...expense,
      amount,
    },
  };
}
