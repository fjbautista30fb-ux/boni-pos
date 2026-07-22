"use client";

import { useMemo, useState } from "react";
import { Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { ExpenseForm } from "@/components/form/expense-form";
import { ConfirmDialog } from "@/components/management/confirm-dialog";
import { ManagementModal } from "@/components/management/management-modal";
import { PageHeader } from "@/components/management/page-header";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { deleteExpense } from "@/server/expenses/delete-expense";
import type { Expense } from "@/types/expense";

function formatMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatExpenseDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function ExpensesPage({
  initialExpenses,
}: {
  initialExpenses: Expense[];
}) {
  const [expenses, setExpenses] = useState(initialExpenses);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);

  const totalAmount = useMemo(
    () => expenses.reduce((sum, expense) => sum + Number(expense.amount), 0),
    [expenses],
  );

  function handleExpenseCreated(expense: Expense) {
    setExpenses((current) =>
      [expense, ...current].sort((a, b) => {
        const dateCompare = b.expense_date.localeCompare(a.expense_date);
        if (dateCompare !== 0) return dateCompare;
        return b.created_at.localeCompare(a.created_at);
      }),
    );
    setAddOpen(false);
  }

  async function handleDelete() {
    if (!deleteTarget) return;

    const result = await deleteExpense({ id: deleteTarget.id });
    if (!result.success) {
      toast.error("Could not delete expense", { description: result.error });
      return;
    }

    setExpenses((current) =>
      current.filter((expense) => String(expense.id) !== String(deleteTarget.id)),
    );
    toast.success("Expense deleted");
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <PageHeader
            title="Expenses"
            description="Track money taken from the store for other expenses"
            buttonText="Add Expense"
            onAction={() => setAddOpen(true)}
          />

          <div className="px-4 lg:px-6">
            <p className="text-sm text-muted-foreground">
              {expenses.length === 0
                ? "No expenses yet."
                : `${expenses.length} ${expenses.length === 1 ? "expense" : "expenses"} · Total ${formatMoney(totalAmount)}`}
            </p>
          </div>

          <div className="px-4 lg:px-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Note</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="w-12">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="py-8 text-center text-muted-foreground"
                    >
                      Add an expense when money leaves the store.
                    </TableCell>
                  </TableRow>
                ) : (
                  expenses.map((expense) => (
                    <TableRow key={expense.id}>
                      <TableCell className="whitespace-nowrap">
                        {formatExpenseDate(expense.expense_date)}
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-muted-foreground">
                        {expense.note?.trim() || "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(expense.amount)}
                      </TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Delete expense"
                          onClick={() => setDeleteTarget(expense)}
                        >
                          <Trash2Icon className="size-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      <ManagementModal
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Add Expense"
        description="Record money taken from the store."
      >
        <ExpenseForm onSuccess={handleExpenseCreated} />
      </ManagementModal>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete expense?"
        description={
          deleteTarget
            ? `Remove ${formatMoney(deleteTarget.amount)}${deleteTarget.note ? ` (${deleteTarget.note})` : ""}? This cannot be undone.`
            : null
        }
        confirmLabel="Delete"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  );
}
