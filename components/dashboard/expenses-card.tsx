import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

function formatMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function ExpensesCard({
  todayExpenses,
  todayExpensesCount,
}: {
  todayExpenses: number;
  todayExpensesCount: number;
}) {
  return (
    <Card className="@container/card">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1.5">
            <CardDescription>Expenses today</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
              {formatMoney(todayExpenses)}
            </CardTitle>
          </div>
          <Link
            href="/seller/expenses"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Expenses
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          {todayExpensesCount === 0
            ? "No expenses recorded today."
            : `${todayExpensesCount} ${todayExpensesCount === 1 ? "expense" : "expenses"} recorded today.`}
        </p>
      </CardContent>
    </Card>
  );
}
