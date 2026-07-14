"use client";

import { MinusIcon, PlusIcon, Trash2Icon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/product";

export type CartLine = {
  product: Product;
  qty: number;
};

function formatMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function cartItemCount(lines: CartLine[]) {
  return lines.reduce((sum, line) => sum + line.qty, 0);
}

export function cartTotal(lines: CartLine[]) {
  return lines.reduce(
    (sum, line) => sum + line.product.price * line.qty,
    0,
  );
}

export { formatMoney as formatCartMoney };

export function PosCartPanel({
  lines,
  onIncrement,
  onDecrement,
  onRemove,
  note,
  onNoteChange,
  onCheckout,
  className,
}: {
  lines: CartLine[];
  onIncrement: (productId: Product["id"]) => void;
  onDecrement: (productId: Product["id"]) => void;
  onRemove: (productId: Product["id"]) => void;
  note: string;
  onNoteChange: (note: string) => void;
  onCheckout: () => void;
  className?: string;
}) {
  const itemCount = cartItemCount(lines);
  const total = cartTotal(lines);
  const canCheckout = lines.length > 0;

  return (
    <div
      className={cn(
        "flex min-h-0 flex-col border bg-background",
        className,
      )}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3">
        <h2 className="text-sm font-semibold tracking-wider uppercase">
          Current Sale
        </h2>
        <p className="text-xs text-muted-foreground tabular-nums">
          {itemCount} {itemCount === 1 ? "item" : "items"}
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {lines.length === 0 ? (
          <p className="flex min-h-32 items-center justify-center px-4 py-8 text-center text-sm text-muted-foreground">
            Tap a product to add it
          </p>
        ) : (
          <ul className="divide-y">
            {lines.map((line) => {
              const lineTotal = line.product.price * line.qty;
              const atMaxStock = line.qty >= line.product.stock_qty;

              return (
                <li
                  key={line.product.id}
                  className="flex flex-col gap-2 px-4 py-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {line.product.name}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {formatMoney(line.product.price)} each
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold tabular-nums">
                      {formatMoney(lineTotal)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-xs"
                        aria-label={`Decrease ${line.product.name}`}
                        onClick={() => onDecrement(line.product.id)}
                      >
                        <MinusIcon />
                      </Button>
                      <span className="min-w-8 text-center text-sm font-medium tabular-nums">
                        {line.qty}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-xs"
                        aria-label={`Increase ${line.product.name}`}
                        disabled={atMaxStock}
                        onClick={() => onIncrement(line.product.id)}
                      >
                        <PlusIcon />
                      </Button>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Remove ${line.product.name}`}
                      onClick={() => onRemove(line.product.id)}
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="mt-auto shrink-0 space-y-4 border-t px-4 py-4">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
            Total
          </p>
          <p className="text-lg font-bold tabular-nums">{formatMoney(total)}</p>
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="pos-sale-note"
            className="text-xs tracking-wider uppercase"
          >
            Note
          </Label>
          <Textarea
            id="pos-sale-note"
            value={note}
            onChange={(event) => onNoteChange(event.target.value)}
            placeholder="Optional note…"
            rows={2}
            className="min-h-16 resize-none"
          />
        </div>

        <Button
          type="button"
          className="h-12 w-full"
          disabled={!canCheckout}
          onClick={onCheckout}
        >
          Checkout
        </Button>
      </div>
    </div>
  );
}
