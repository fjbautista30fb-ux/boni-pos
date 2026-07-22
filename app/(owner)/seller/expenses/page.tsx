import { ExpensesPage } from "@/components/expenses/expenses-page";
import { requireSellerStoreId } from "@/lib/auth/session";
import { queryExpenses } from "@/lib/queries/expenses";
import type { Expense } from "@/types/expense";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page() {
  const storeId = await requireSellerStoreId();
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  let expenses: Expense[] = [];
  try {
    expenses = await queryExpenses(supabase, storeId);
  } catch {
    expenses = [];
  }

  return <ExpensesPage initialExpenses={expenses} />;
}
