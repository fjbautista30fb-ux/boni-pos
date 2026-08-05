"use client";

import { useMemo, useState, type FormEvent } from "react";
import { SearchIcon, XIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { createStockAdjustmentBulk } from "@/server/stock-adjustment/create-stock-adjustment-bulk";
import type { Product } from "@/types/product";
import type { StockAdjustmentListItem } from "@/types/stock-adjustment";

type StagedLine = {
  productId: string;
  name: string;
  currentQty: number;
  actualQty: string;
};

function todayDateInputValue() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDiff(value: number) {
  if (value > 0) return `+${value}`;
  return String(value);
}

export function StockAdjustmentForm({
  products,
  onSuccess,
  onCancel,
}: {
  products: Product[];
  onSuccess?: (rows: StockAdjustmentListItem[]) => void;
  onCancel?: () => void;
}) {
  const [adjustmentDate, setAdjustmentDate] = useState(todayDateInputValue);
  const [reason, setReason] = useState("");
  const [search, setSearch] = useState("");
  const [staged, setStaged] = useState<StagedLine[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((product) => {
      const name = product.name.toLowerCase();
      const sku = (product.sku ?? "").toLowerCase();
      return name.includes(q) || sku.includes(q);
    });
  }, [products, search]);

  const stagedIds = useMemo(
    () => new Set(staged.map((line) => line.productId)),
    [staged],
  );

  function handleSelectProduct(product: Product) {
    const id = String(product.id);
    if (stagedIds.has(id)) return;

    setStaged((current) => [
      ...current,
      {
        productId: id,
        name: product.name,
        currentQty: Number(product.stock_qty),
        actualQty: "",
      },
    ]);
  }

  function updateLine(
    productId: string,
    patch: Partial<Pick<StagedLine, "actualQty">>,
  ) {
    setStaged((current) =>
      current.map((line) =>
        line.productId === productId ? { ...line, ...patch } : line,
      ),
    );
  }

  function removeLine(productId: string) {
    setStaged((current) =>
      current.filter((line) => line.productId !== productId),
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(adjustmentDate)) {
      toast.error("Enter a valid date");
      return;
    }

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      toast.error("Reason is required");
      return;
    }

    const lines: {
      product_id: string;
      previous_qty: number;
      actual_qty: number;
    }[] = [];

    for (const line of staged) {
      if (line.actualQty.trim() === "") {
        continue;
      }

      const actualQty = Number(line.actualQty);

      if (!Number.isInteger(actualQty) || actualQty < 0) {
        toast.error(`Invalid actual stock for ${line.name}`);
        return;
      }

      if (actualQty === line.currentQty) {
        continue;
      }

      lines.push({
        product_id: line.productId,
        previous_qty: line.currentQty,
        actual_qty: actualQty,
      });
    }

    if (lines.length === 0) {
      toast.error("Enter an actual stock that differs for at least one product");
      return;
    }

    setSubmitting(true);
    try {
      const result = await createStockAdjustmentBulk({
        stock_adjustment_date: adjustmentDate,
        reason: trimmedReason,
        lines,
      });

      if (!result.success) {
        toast.error("Could not save stock adjustment", {
          description: result.error,
        });
        return;
      }

      toast.success(
        `Saved ${result.data.length} adjustment${result.data.length === 1 ? "" : "s"}`,
      );
      setStaged([]);
      setSearch("");
      setReason("");
      setAdjustmentDate(todayDateInputValue());
      onSuccess?.(result.data);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="stock_adjustment_date">Date</Label>
          <Input
            id="stock_adjustment_date"
            type="date"
            value={adjustmentDate}
            onChange={(event) => setAdjustmentDate(event.target.value)}
            required
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="stock_adjustment_reason">Reason</Label>
          <Input
            id="stock_adjustment_reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="e.g. Physical count"
            required
          />
        </div>
      </div>

      <div className="grid h-80 gap-3 overflow-hidden md:grid-cols-[1fr_2fr]">
        <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-md border">
          <div className="shrink-0 border-b p-2">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search products"
                aria-label="Search products"
                className="h-8 pl-8"
              />
            </div>
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto p-1">
            {filteredProducts.length === 0 ? (
              <li className="px-2 py-6 text-center text-sm text-muted-foreground">
                No products found.
              </li>
            ) : (
              filteredProducts.map((product) => {
                const id = String(product.id);
                const isStaged = stagedIds.has(id);

                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => handleSelectProduct(product)}
                      disabled={isStaged}
                      className={cn(
                        "flex w-full flex-col gap-0.5 rounded-none px-2 py-2 text-left text-sm transition-colors",
                        isStaged
                          ? "bg-muted/60 text-muted-foreground"
                          : "hover:bg-accent hover:text-accent-foreground",
                      )}
                    >
                      <span className="truncate font-medium">
                        {product.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {product.sku?.trim() || "No SKU"} · Stock{" "}
                        {Number(product.stock_qty)}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>

        <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-md border">
          {staged.length === 0 ? (
            <div className="flex h-full items-center justify-center p-6 text-sm text-muted-foreground">
              Select products from the list
            </div>
          ) : (
            <ul className="min-h-0 flex-1 divide-y overflow-y-auto">
              {staged.map((line) => {
                const actualQty =
                  line.actualQty.trim() === ""
                    ? Number.NaN
                    : Number(line.actualQty);
                const difference = Number.isFinite(actualQty)
                  ? actualQty - line.currentQty
                  : null;

                return (
                  <li
                    key={line.productId}
                    className="grid gap-2 p-3 sm:grid-cols-[minmax(0,1.4fr)_5.5rem_5.5rem_5rem_auto] sm:items-end"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {line.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Selected product
                      </p>
                    </div>
                    <div className="grid gap-1">
                      <span className="text-xs text-muted-foreground">
                        Current
                      </span>
                      <p className="flex h-8 items-center text-sm tabular-nums">
                        {line.currentQty}
                      </p>
                    </div>
                    <div className="grid gap-1">
                      <Label
                        htmlFor={`actual-${line.productId}`}
                        className="text-xs"
                      >
                        Actual
                      </Label>
                      <Input
                        id={`actual-${line.productId}`}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step={1}
                        value={line.actualQty}
                        onChange={(event) =>
                          updateLine(line.productId, {
                            actualQty: event.target.value,
                          })
                        }
                        className="h-8"
                      />
                    </div>
                    <div className="grid gap-1">
                      <span className="text-xs text-muted-foreground">
                        Diff
                      </span>
                      <p
                        className={cn(
                          "flex h-8 items-center text-sm tabular-nums",
                          difference != null &&
                            difference > 0 &&
                            "text-emerald-600",
                          difference != null &&
                            difference < 0 &&
                            "text-destructive",
                        )}
                      >
                        {difference == null ? "—" : formatDiff(difference)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${line.name}`}
                      onClick={() => removeLine(line.productId)}
                      className="justify-self-end"
                    >
                      <XIcon className="size-4" />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={submitting || staged.length === 0}>
          {submitting ? "Saving..." : "Save Adjustment"}
        </Button>
      </DialogFooter>
    </form>
  );
}
