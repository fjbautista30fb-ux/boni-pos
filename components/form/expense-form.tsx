"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import {
  expenseFormSchema,
  type ExpenseFormValues,
} from "@/components/form/expense-form-schema";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createExpense } from "@/server/expenses/create-expense";
import type { Expense } from "@/types/expense";

function todayInputValue() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function ExpenseForm({
  onSuccess,
}: {
  onSuccess?: (expense: Expense) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseFormSchema),
    defaultValues: {
      amount: undefined,
      note: "",
      expense_date: todayInputValue(),
    },
  });

  async function onSubmit(values: ExpenseFormValues) {
    const result = await createExpense({
      amount: values.amount,
      note: values.note?.trim() ? values.note.trim() : undefined,
      expense_date: values.expense_date,
    });

    if (!result.success) {
      toast.error("Could not save expense", { description: result.error });
      return;
    }

    toast.success("Expense saved", {
      description: Number(result.data.amount).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    });

    reset({
      amount: undefined,
      note: "",
      expense_date: todayInputValue(),
    });

    onSuccess?.(result.data);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="expense_amount">Amount</Label>
        <Input
          id="expense_amount"
          type="number"
          step="0.01"
          min="0"
          placeholder="0.00"
          aria-invalid={Boolean(errors.amount)}
          {...register("amount", { valueAsNumber: true })}
        />
        {errors.amount ? (
          <p className="text-sm text-destructive">{errors.amount.message}</p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="expense_date">Date</Label>
        <Input
          id="expense_date"
          type="date"
          aria-invalid={Boolean(errors.expense_date)}
          {...register("expense_date")}
        />
        {errors.expense_date ? (
          <p className="text-sm text-destructive">
            {errors.expense_date.message}
          </p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="expense_note">Note (optional)</Label>
        <Textarea
          id="expense_note"
          placeholder="e.g. Bought plastic bags, owner withdrawal…"
          rows={2}
          className="min-h-16 resize-none"
          aria-invalid={Boolean(errors.note)}
          {...register("note")}
        />
        {errors.note ? (
          <p className="text-sm text-destructive">{errors.note.message}</p>
        ) : null}
      </div>

      <DialogFooter>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : "Save Expense"}
        </Button>
      </DialogFooter>
    </form>
  );
}
