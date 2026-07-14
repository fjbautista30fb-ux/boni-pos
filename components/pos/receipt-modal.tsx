"use client";

import { formatCartMoney } from "@/components/pos/cart-panel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PaymentMode, PaymentStatus } from "@/types/transaction";

export type ReceiptLine = {
  name: string;
  qty: number;
  price: number;
};

export type ReceiptData = {
  transactionId: string | number;
  lines: ReceiptLine[];
  note: string;
  total: number;
  amountPaid: number;
  paymentMode: PaymentMode;
  paymentStatus: PaymentStatus;
  createdAt: Date;
};

function deriveStatus(amountPaid: number, total: number): PaymentStatus {
  if (amountPaid <= 0) return "Unpaid";
  if (amountPaid < total) return "Partial";
  return "Paid";
}

export function buildReceiptStatus(
  amountPaid: number,
  total: number,
): PaymentStatus {
  return deriveStatus(amountPaid, total);
}

export function PosReceiptModal({
  open,
  onOpenChange,
  receipt,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  receipt: ReceiptData | null;
}) {
  if (!receipt) return null;

  const change = receipt.amountPaid - receipt.total;
  const itemCount = receipt.lines.reduce((sum, line) => sum + line.qty, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Receipt</DialogTitle>
            <DialogDescription>
              Sale #{receipt.transactionId} ·{" "}
              {receipt.createdAt.toLocaleString()}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="border">
              <ul className="divide-y">
                {receipt.lines.map((line, index) => (
                  <li
                    key={`${line.name}-${index}`}
                    className="flex items-start justify-between gap-3 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{line.name}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {line.qty} × {formatCartMoney(line.price)}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-medium tabular-nums">
                      {formatCartMoney(line.price * line.qty)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            {receipt.note.trim() ? (
              <div className="space-y-1">
                <p className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
                  Note
                </p>
                <p className="text-sm whitespace-pre-wrap">{receipt.note.trim()}</p>
              </div>
            ) : null}

            <div className="space-y-2 border-t pt-3 text-sm">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-muted-foreground">
                  Total ({itemCount} {itemCount === 1 ? "item" : "items"})
                </span>
                <span className="font-bold tabular-nums">
                  {formatCartMoney(receipt.total)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-muted-foreground">Cash given</span>
                <span className="tabular-nums">
                  {formatCartMoney(receipt.amountPaid)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-muted-foreground">Change</span>
                <span className="tabular-nums">
                  {formatCartMoney(Math.max(change, 0))}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-muted-foreground">Payment</span>
                <span className="font-medium">
                  {receipt.paymentMode} · {receipt.paymentStatus}
                </span>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              className="w-full sm:w-auto"
              onClick={() => onOpenChange(false)}
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
