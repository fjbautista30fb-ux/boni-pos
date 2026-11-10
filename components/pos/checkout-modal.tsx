"use client";

import { useState } from "react";

import {
  cartItemCount,
  cartTotal,
  formatCartMoney,
  type CartLine,
} from "@/components/pos/cart-panel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PaymentMode, PaymentStatus } from "@/types/transaction";

function deriveStatus(amountPaid: number, total: number): PaymentStatus {
  if (amountPaid <= 0) return "Unpaid";
  if (amountPaid < total) return "Partial";
  return "Paid";
}

function availableModes(
  amountPaid: number,
  total: number,
): PaymentMode[] {
  if (amountPaid === 0) return ["Credit"];
  if (amountPaid > 0 && amountPaid < total) return ["Cash", "Online"];
  if (amountPaid >= total) return ["Cash", "Online"];
  return [];
}

export function PosCheckoutModal({
  open,
  onOpenChange,
  lines,
  note,
  customerName,
  hasCustomer,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lines: CartLine[];
  note: string;
  customerName: string | null;
  hasCustomer: boolean;
  saving?: boolean;
  onSave: (payload: {
    amountPaid: number;
    paymentMode: PaymentMode;
  }) => void | Promise<void>;
}) {
  const [cashGiven, setCashGiven] = useState("");
  const [chosenMode, setChosenMode] = useState<PaymentMode | null>(null);
  const [wasOpen, setWasOpen] = useState(open);

  // Start each opening with a blank payment form.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setCashGiven("");
      setChosenMode(null);
    }
  }

  const total = cartTotal(lines);
  const itemCount = cartItemCount(lines);
  const cashValue = Number.parseFloat(cashGiven);
  const hasValidCash = Number.isFinite(cashValue) && cashValue >= 0;
  const amountPaid = hasValidCash ? cashValue : null;
  const modes =
    amountPaid === null ? [] : availableModes(amountPaid, total);
  const status =
    amountPaid === null ? null : deriveStatus(amountPaid, total);
  const change =
    amountPaid === null ? null : amountPaid - total;
  // A single valid mode is picked for the cashier; otherwise use their choice
  // as long as it is still valid for the amount given.
  const paymentMode: PaymentMode | null =
    amountPaid === null
      ? null
      : modes.length === 1
        ? modes[0]
        : chosenMode && modes.includes(chosenMode)
          ? chosenMode
          : null;
  const needsCustomer = status !== null && status !== "Paid";
  const missingCustomer = needsCustomer && !hasCustomer;
  const canSave =
    amountPaid !== null &&
    paymentMode !== null &&
    modes.includes(paymentMode) &&
    !missingCustomer &&
    !saving;

  async function handleSave() {
    if (!canSave || amountPaid === null || !paymentMode) return;
    await onSave({ amountPaid, paymentMode });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Sale Summary</DialogTitle>
            <DialogDescription>
              Enter cash given, choose payment, then save.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="max-h-48 overflow-y-auto border">
              <ul className="divide-y">
                {lines.map((line) => (
                  <li
                    key={line.product.id}
                    className="flex items-start justify-between gap-3 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {line.product.name}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {line.qty} × {formatCartMoney(line.product.price)}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-medium tabular-nums">
                      {formatCartMoney(line.product.price * line.qty)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            {note.trim() ? (
              <div className="space-y-1">
                <p className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
                  Note
                </p>
                <p className="text-sm whitespace-pre-wrap">{note.trim()}</p>
              </div>
            ) : null}

            <div className="space-y-1">
              <p className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
                Customer
              </p>
              <p className="text-sm">{customerName ?? "Walk-in (no customer)"}</p>
              {missingCustomer ? (
                <p className="text-sm text-destructive">
                  Select a customer in the cart for utang or partial payment.
                </p>
              ) : null}
            </div>

            <div className="flex items-baseline justify-between gap-2 border-t pt-3">
              <div>
                <p className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
                  Total
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {itemCount} {itemCount === 1 ? "item" : "items"}
                </p>
              </div>
              <p className="text-xl font-bold tabular-nums">
                {formatCartMoney(total)}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pos-cash-given">Cash given</Label>
              <Input
                id="pos-cash-given"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={cashGiven}
                onChange={(event) => setCashGiven(event.target.value)}
                placeholder="0.00"
                autoFocus
                disabled={saving}
              />
              {change !== null ? (
                <p className="text-sm text-muted-foreground tabular-nums">
                  {change < 0
                    ? `Short by ${formatCartMoney(Math.abs(change))}`
                    : `Change ${formatCartMoney(change)}`}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
                  Payment
                </p>
                {status ? (
                  <p className="text-xs font-medium tracking-wider uppercase text-muted-foreground">
                    {status}
                  </p>
                ) : null}
              </div>
              {amountPaid === null ? (
                <p className="text-sm text-muted-foreground">
                  Enter cash given to see payment options
                </p>
              ) : (
                <div
                  className={
                    modes.length === 1
                      ? "grid grid-cols-1 gap-2"
                      : "grid grid-cols-2 gap-2"
                  }
                  role="group"
                  aria-label="Payment method"
                >
                  {modes.map((mode) => {
                    const selected = paymentMode === mode;
                    return (
                      <Button
                        key={mode}
                        type="button"
                        variant={selected ? "default" : "outline"}
                        size="sm"
                        className="h-11"
                        aria-pressed={selected}
                        disabled={saving}
                        onClick={() => setChosenMode(mode)}
                      >
                        {mode}
                      </Button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Back
            </Button>
            <Button type="button" disabled={!canSave} onClick={handleSave}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
