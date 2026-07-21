"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { collectPayment } from "@/server/customers/collect-payment";
import type { CustomerPayment } from "@/types/customer";

export function AddPaymentForm({
  customerId,
  maxAmount,
  onSuccess,
}: {
  customerId: string | number;
  maxAmount: number;
  onSuccess?: (payload: {
    payment: CustomerPayment;
    applied: number;
    remainingOwed: number;
  }) => void;
}) {
  const [amount, setAmount] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const value = Number.parseFloat(amount);
  const hasValidAmount = Number.isFinite(value) && value > 0;
  const exceedsOwed = hasValidAmount && value > maxAmount + 1e-9;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!hasValidAmount || isSubmitting) return;

    if (maxAmount <= 0) {
      toast.error("This customer has no outstanding utang");
      return;
    }

    setIsSubmitting(true);
    const result = await collectPayment({
      customer_id: customerId,
      amount: value,
    });
    setIsSubmitting(false);

    if (!result.success) {
      toast.error("Could not record payment", {
        description: result.error,
      });
      return;
    }

    const capped = value > result.data.applied;
    toast.success("Payment recorded", {
      description: capped
        ? `Applied ${result.data.applied.toFixed(2)} (capped to outstanding balance)`
        : `Applied ${result.data.applied.toFixed(2)}`,
    });

    setAmount("");
    onSuccess?.(result.data);
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <div className="rounded-md border bg-muted/40 px-3 py-2 text-sm">
        <p className="text-muted-foreground">Outstanding utang</p>
        <p className="font-medium tabular-nums">{maxAmount.toFixed(2)}</p>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="payment_amount">Amount</Label>
        <Input
          id="payment_amount"
          type="number"
          inputMode="decimal"
          min={0.01}
          step="0.01"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          placeholder="0.00"
          autoFocus
          disabled={isSubmitting || maxAmount <= 0}
          aria-invalid={exceedsOwed}
        />
        {exceedsOwed ? (
          <p className="text-sm text-muted-foreground">
            Amount is higher than outstanding. Only{" "}
            <span className="tabular-nums">{maxAmount.toFixed(2)}</span> will be
            applied.
          </p>
        ) : null}
      </div>

      <DialogFooter>
        <Button
          type="submit"
          disabled={!hasValidAmount || isSubmitting || maxAmount <= 0}
        >
          {isSubmitting ? "Saving..." : "Record Payment"}
        </Button>
      </DialogFooter>
    </form>
  );
}
