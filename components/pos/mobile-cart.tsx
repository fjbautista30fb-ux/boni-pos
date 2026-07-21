"use client";

import { useState } from "react";
import { ShoppingCartIcon } from "lucide-react";

import {
  cartItemCount,
  cartTotal,
  formatCartMoney,
  type CartLine,
  PosCartPanel,
} from "@/components/pos/cart-panel";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { Customer } from "@/types/customer";
import type { Product } from "@/types/product";

export function PosMobileCart({
  lines,
  onIncrement,
  onDecrement,
  onRemove,
  note,
  onNoteChange,
  customers,
  customerId,
  onCustomerIdChange,
  onCheckout,
}: {
  lines: CartLine[];
  onIncrement: (productId: Product["id"]) => void;
  onDecrement: (productId: Product["id"]) => void;
  onRemove: (productId: Product["id"]) => void;
  note: string;
  onNoteChange: (note: string) => void;
  customers: Customer[];
  customerId: string | number | null;
  onCustomerIdChange: (customerId: string | number | null) => void;
  onCheckout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const itemCount = cartItemCount(lines);
  const total = cartTotal(lines);

  function handleCheckout() {
    setOpen(false);
    onCheckout();
  }

  return (
    <>
      <div
        className="fixed inset-x-0 z-30 border-t bg-background md:hidden"
        style={{
          bottom: "calc(4rem + env(safe-area-inset-bottom))",
        }}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center border bg-muted">
              <ShoppingCartIcon className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-wider uppercase">
                Current Sale
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {itemCount} {itemCount === 1 ? "item" : "items"}
              </p>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[10px] font-semibold tracking-wider uppercase text-muted-foreground">
              Total
            </p>
            <p className="text-base font-bold tabular-nums">
              {formatCartMoney(total)}
            </p>
          </div>
        </button>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="max-h-[90vh] gap-0 p-0 md:hidden"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Current Sale</SheetTitle>
          </SheetHeader>
          <PosCartPanel
            lines={lines}
            onIncrement={onIncrement}
            onDecrement={onDecrement}
            onRemove={onRemove}
            note={note}
            onNoteChange={onNoteChange}
            customers={customers}
            customerId={customerId}
            onCustomerIdChange={onCustomerIdChange}
            onCheckout={handleCheckout}
            className="max-h-[90vh] min-h-[60vh] border-0"
          />
        </SheetContent>
      </Sheet>
    </>
  );
}
