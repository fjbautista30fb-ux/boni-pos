"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import {
  cashMovementFormSchema,
  type CashMovementFormValues,
} from "@/components/form/cash-movement-form-schema";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createCashMovement } from "@/server/cash-transaction/create-cash-movement";
import type { CashTransaction } from "@/types/cash-transaction";

function todayInputValue() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function CashMovementForm({
  mode,
  onSuccess,
}: {
  mode: "in" | "out";
  onSuccess?: (row: CashTransaction) => void;
}) {
  const isIn = mode === "in";
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CashMovementFormValues>({
    resolver: zodResolver(cashMovementFormSchema),
    defaultValues: {
      amount: undefined,
      note: "",
      date: todayInputValue(),
    },
  });

  async function onSubmit(values: CashMovementFormValues) {
    const result = await createCashMovement({
      mode,
      amount: values.amount,
      note: values.note?.trim() ? values.note.trim() : undefined,
      date: values.date,
    });

    if (!result.success) {
      toast.error(isIn ? "Could not record cash in" : "Could not record cash out", {
        description: result.error,
      });
      return;
    }

    toast.success(isIn ? "Cash in recorded" : "Cash out recorded", {
      description: Number(result.data.amount).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    });

    reset({
      amount: undefined,
      note: "",
      date: todayInputValue(),
    });

    onSuccess?.(result.data);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor={`cash_${mode}_amount`}>Amount</Label>
        <Input
          id={`cash_${mode}_amount`}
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
        <Label htmlFor={`cash_${mode}_date`}>Date</Label>
        <Input
          id={`cash_${mode}_date`}
          type="date"
          aria-invalid={Boolean(errors.date)}
          {...register("date")}
        />
        {errors.date ? (
          <p className="text-sm text-destructive">{errors.date.message}</p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor={`cash_${mode}_note`}>Note (optional)</Label>
        <Textarea
          id={`cash_${mode}_note`}
          placeholder={
            isIn
              ? "e.g. Change from vault…"
              : "e.g. End-of-day drop to vault…"
          }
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
          {isSubmitting
            ? "Saving..."
            : isIn
              ? "Save Cash In"
              : "Save Cash Out"}
        </Button>
      </DialogFooter>
    </form>
  );
}
