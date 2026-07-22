import type { Expense } from "@/types/expense";

export type ExpenseActionResult =
  | { success: true; data: Expense }
  | { success: false; error: string };

export type ExpenseDeleteResult =
  | { success: true; data: { id: string | number } }
  | { success: false; error: string };
