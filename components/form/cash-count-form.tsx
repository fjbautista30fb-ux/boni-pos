"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import {
  cashCountFormSchema,
  type CashCountFormValues,
} from "@/components/form/cash-count-form-schema";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCashMoney } from "@/lib/cash/cash-transaction-display";
import { createCashCount } from "@/server/cash-transaction/create-cash-count";
import type { CashCount } from "@/types/cash-count";

function todayInputValue() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function CashCountForm({
  expected,
  onSuccess,
}: {
  /** Drawer balance shown as a hint; the server recomputes it when saving. */
  expected: number;
  onSuccess?: (row: CashCount) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CashCountFormValues>({
    resolver: zodResolver(cashCountFormSchema),
    defaultValues: { counted: undefined, note: "", date: todayInputValue() },
  });

  const counted = watch("counted");
  const hasCounted = typeof counted === "number" && Number.isFinite(counted);
  const preview = hasCounted ? counted - expected : null;

  async function onSubmit(values: CashCountFormValues) {
    const result = await createCashCount({
      counted: values.counted,
      note: values.note?.trim() ? values.note.trim() : undefined,
      date: values.date,
    });

    if (!result.success) {
      toast.error("Could not save cash count", { description: result.error });
      return;
    }

    const diff = result.data.difference;
    toast.success("Cash count saved", {
      description:
        Math.abs(diff) < 0.005
          ? "Drawer matches the ledger."
          : `${diff < 0 ? "Short" : "Over"} by ${formatCashMoney(Math.abs(diff))}`,
    });

    reset({ counted: undefined, note: "", date: todayInputValue() });
    onSuccess?.(result.data);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
      <div className="rounded-md border bg-muted/40 p-3 text-sm">
        <span className="text-muted-foreground">Expected in drawer: </span>
        <span className="font-medium tabular-nums">
          {formatCashMoney(expected)}
        </span>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="cash_count_counted">Counted cash</Label>
        <Input
          id="cash_count_counted"
          type="number"
          step="0.01"
          min="0"
          placeholder="0.00"
          aria-invalid={Boolean(errors.counted)}
          {...register("counted", { valueAsNumber: true })}
        />
        {preview !== null ? (
          <p
            className={`text-sm tabular-nums ${
              Math.abs(preview) < 0.005
                ? "text-muted-foreground"
                : "text-destructive"
            }`}
          >
            {Math.abs(preview) < 0.005
              ? "Matches the ledger."
              : `${preview < 0 ? "Short" : "Over"} by ${formatCashMoney(Math.abs(preview))}`}
          </p>
        ) : null}
        {errors.counted ? (
          <p className="text-sm text-destructive">{errors.counted.message}</p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="cash_count_date">Date</Label>
        <Input
          id="cash_count_date"
          type="date"
          aria-invalid={Boolean(errors.date)}
          {...register("date")}
        />
        {errors.date ? (
          <p className="text-sm text-destructive">{errors.date.message}</p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="cash_count_note">Note (optional)</Label>
        <Textarea
          id="cash_count_note"
          placeholder="e.g. End of day count…"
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
          {isSubmitting ? "Saving..." : "Save Count"}
        </Button>
      </DialogFooter>
    </form>
  );
}
