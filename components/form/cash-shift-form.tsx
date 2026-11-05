"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCashMoney } from "@/lib/cash/cash-transaction-display";
import {
  closeCashShift,
  openCashShift,
} from "@/server/cash-transaction/cash-shift";
import type { CashShift } from "@/types/cash-shift";

export function CashShiftForm({
  mode,
  expected,
  onSuccess,
}: {
  mode: "open" | "close";
  /** Drawer balance from the ledger, shown as a hint; the server recomputes it. */
  expected: number;
  onSuccess?: (shift: CashShift) => void;
}) {
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const countedNumber = counted.trim() === "" ? null : Number(counted);
  const valid = countedNumber !== null && Number.isFinite(countedNumber) && countedNumber >= 0;
  const diff = valid ? countedNumber - expected : null;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || submitting) return;

    setSubmitting(true);
    const action = mode === "open" ? openCashShift : closeCashShift;
    const result = await action({
      counted: countedNumber,
      note: note.trim() ? note.trim() : undefined,
    });
    setSubmitting(false);

    if (!result.success) {
      toast.error(
        mode === "open" ? "Could not open the shift" : "Could not close the shift",
        { description: result.error },
      );
      return;
    }

    const shiftDiff =
      mode === "open"
        ? result.data.opening_counted - result.data.opening_expected
        : (result.data.closing_counted ?? 0) - (result.data.closing_expected ?? 0);

    toast.success(mode === "open" ? "Shift opened" : "Shift closed", {
      description:
        Math.abs(shiftDiff) < 0.005
          ? "Drawer matches the ledger."
          : `${shiftDiff < 0 ? "Short" : "Over"} by ${formatCashMoney(Math.abs(shiftDiff))}`,
    });

    setCounted("");
    setNote("");
    onSuccess?.(result.data);
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <div className="rounded-md border bg-muted/40 p-3 text-sm">
        <span className="text-muted-foreground">Expected in drawer: </span>
        <span className="font-medium tabular-nums">
          {formatCashMoney(expected)}
        </span>
      </div>

      <div className="grid gap-2">
        <Label htmlFor={`shift_${mode}_counted`}>
          {mode === "open" ? "Cash counted at opening" : "Cash counted at closing"}
        </Label>
        <Input
          id={`shift_${mode}_counted`}
          type="number"
          step="0.01"
          min="0"
          placeholder="0.00"
          value={counted}
          onChange={(event) => setCounted(event.target.value)}
        />
        {diff !== null ? (
          <p
            className={`text-sm tabular-nums ${
              Math.abs(diff) < 0.005 ? "text-muted-foreground" : "text-destructive"
            }`}
          >
            {Math.abs(diff) < 0.005
              ? "Matches the ledger."
              : `${diff < 0 ? "Short" : "Over"} by ${formatCashMoney(Math.abs(diff))}`}
          </p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor={`shift_${mode}_note`}>Note (optional)</Label>
        <Textarea
          id={`shift_${mode}_note`}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder={mode === "open" ? "e.g. Morning shift…" : "e.g. Closing count…"}
          rows={2}
          maxLength={500}
          className="min-h-16 resize-none"
        />
      </div>

      <DialogFooter>
        <Button type="submit" disabled={!valid || submitting}>
          {submitting
            ? "Saving..."
            : mode === "open"
              ? "Open Shift"
              : "Close Shift"}
        </Button>
      </DialogFooter>
    </form>
  );
}
