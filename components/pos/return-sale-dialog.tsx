"use client";

import { useState } from "react";
import { toast } from "sonner";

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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { previewReturn } from "@/lib/returns";
import { createSaleReturn } from "@/server/transactions/create-sale-return";
import type { TransactionWithItems } from "@/types/transaction";

export function ReturnSaleDialog({
  sale,
  storeId,
  onOpenChange,
  onReturned,
}: {
  sale: TransactionWithItems | null;
  storeId: string | number;
  onOpenChange: (open: boolean) => void;
  onReturned: () => void | Promise<void>;
}) {
  return (
    <Dialog
      open={sale !== null}
      onOpenChange={onOpenChange}
    >
      {sale ? (
        // Keyed by sale so the quantities reset for each sale.
        <ReturnForm
          key={sale.id}
          sale={sale}
          storeId={storeId}
          onClose={() => onOpenChange(false)}
          onReturned={onReturned}
        />
      ) : null}
    </Dialog>
  );
}

function ReturnForm({
  sale,
  storeId,
  onClose,
  onReturned,
}: {
  sale: TransactionWithItems;
  storeId: string | number;
  onClose: () => void;
  onReturned: () => void | Promise<void>;
}) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const returnable = sale.items.filter(
    (item) => item.product_id != null && item.quantity > 0,
  );

  const value = returnable.reduce(
    (sum, item) => sum + (quantities[String(item.id)] ?? 0) * item.price,
    0,
  );
  const preview = previewReturn({
    totalAmount: sale.total_amount,
    amountPaid: sale.amount_paid,
    paymentMode: sale.payment_mode,
    value,
  });
  const hasSelection = returnable.some(
    (item) => (quantities[String(item.id)] ?? 0) > 0,
  );

  function setQty(itemId: string | number, max: number, raw: string) {
    const parsed = Math.floor(Number(raw));
    const next = Number.isFinite(parsed) ? Math.min(max, Math.max(0, parsed)) : 0;
    setQuantities((current) => ({ ...current, [String(itemId)]: next }));
  }

  async function submit() {
    if (!hasSelection || saving) return;
    setSaving(true);

    const result = await createSaleReturn({
      storeId,
      transactionId: sale.id,
      items: returnable
        .filter((item) => (quantities[String(item.id)] ?? 0) > 0)
        .map((item) => ({
          productId: item.product_id as string | number,
          quantity: quantities[String(item.id)],
        })),
      note,
    });

    setSaving(false);

    if (!result.success) {
      toast.error("Could not record the return", { description: result.error });
      return;
    }

    toast.success("Return recorded", {
      description: [
        `Sale #${sale.id}`,
        preview.cashRefund > 0
          ? `refund ${formatCartMoney(preview.cashRefund)} from drawer`
          : preview.utangReduced > 0
            ? `utang reduced by ${formatCartMoney(preview.utangReduced)}`
            : null,
      ]
        .filter(Boolean)
        .join(" · "),
    });

    await onReturned();
    onClose();
  }

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Return items</DialogTitle>
        <DialogDescription>
          Sale #{sale.id} · {sale.payment_mode ?? "—"} · paid{" "}
          {formatCartMoney(sale.amount_paid)} of{" "}
          {formatCartMoney(sale.total_amount)}
        </DialogDescription>
      </DialogHeader>

      {returnable.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          This sale has no items left to return.
        </p>
      ) : (
        <div className="space-y-4">
          <ul className="divide-y border">
            {returnable.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {item.product_name ?? "Unknown product"}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    Sold {item.quantity} × {formatCartMoney(item.price)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <label
                    htmlFor={`return_qty_${item.id}`}
                    className="text-xs text-muted-foreground"
                  >
                    Return
                  </label>
                  <Input
                    id={`return_qty_${item.id}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={item.quantity}
                    step={1}
                    className="w-16 text-right tabular-nums"
                    value={quantities[String(item.id)] ?? 0}
                    onChange={(event) =>
                      setQty(item.id, item.quantity, event.target.value)
                    }
                  />
                </div>
              </li>
            ))}
          </ul>

          <div className="space-y-2 border-t pt-3 text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-muted-foreground">Value returned</span>
              <span className="font-bold tabular-nums">
                {formatCartMoney(preview.value)}
              </span>
            </div>
            {preview.cashRefund > 0 ? (
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-muted-foreground">
                  Cash to hand back (from drawer)
                </span>
                <span className="font-medium tabular-nums">
                  {formatCartMoney(preview.cashRefund)}
                </span>
              </div>
            ) : null}
            {preview.refundedElsewhere > 0 ? (
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-muted-foreground">
                  To refund outside the app (online payment)
                </span>
                <span className="font-medium tabular-nums">
                  {formatCartMoney(preview.refundedElsewhere)}
                </span>
              </div>
            ) : null}
            {preview.utangReduced > 0 ? (
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-muted-foreground">Utang reduced by</span>
                <span className="font-medium tabular-nums">
                  {formatCartMoney(preview.utangReduced)}
                </span>
              </div>
            ) : null}
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-muted-foreground">New sale total</span>
              <span className="tabular-nums">
                {formatCartMoney(preview.newTotal)}
              </span>
            </div>
          </div>

          <Textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Reason (optional), e.g. damaged, wrong item…"
            rows={2}
            maxLength={500}
            className="min-h-16 resize-none"
            aria-label="Return note"
          />

          <p className="text-sm text-muted-foreground">
            Stock goes back to inventory. This cannot be undone.
          </p>
        </div>
      )}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={saving}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          type="button"
          disabled={saving || !hasSelection}
          onClick={submit}
        >
          {saving ? "Saving..." : "Confirm return"}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
