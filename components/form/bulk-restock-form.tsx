"use client";

import { useMemo, useState } from "react";
import { Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { restockProductsBulk } from "@/server/products/restock-products-bulk";
import type { Product } from "@/types/product";

type LineState = {
  quantity: string;
  cost: string;
  price: string;
};

type LineField = "quantity" | "cost" | "price";
type LineErrors = Partial<Record<LineField, string>>;

type PendingItem = {
  product_id: string | number;
  name: string;
  quantity: number;
  cost: number;
  price: number;
  currentQty: number;
  nextQty: number;
};

function defaultLine(product: Product): LineState {
  return {
    quantity: "1",
    cost: String(Number(product.cost)),
    price: String(Number(product.price)),
  };
}

function buildInitialLines(products: Product[]): Record<string, LineState> {
  const lines: Record<string, LineState> = {};
  for (const product of products) {
    lines[String(product.id)] = defaultLine(product);
  }
  return lines;
}

export function BulkRestockForm({
  products,
  onSuccess,
}: {
  products: Product[];
  onSuccess?: (products: Product[]) => void;
}) {
  const [step, setStep] = useState<"edit" | "confirm">("edit");
  const [note, setNote] = useState("");
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set());
  const [lines, setLines] = useState<Record<string, LineState>>(() =>
    buildInitialLines(products),
  );
  const [lineErrors, setLineErrors] = useState<Record<string, LineErrors>>({});
  const [pendingItems, setPendingItems] = useState<PendingItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const rows = useMemo(
    () => products.filter((product) => !removedIds.has(String(product.id))),
    [products, removedIds],
  );

  function getLine(product: Product): LineState {
    return lines[String(product.id)] ?? defaultLine(product);
  }

  const totalRestockValue = useMemo(
    () =>
      rows.reduce((sum, product) => {
        const line = getLine(product);
        const quantity = Number(line.quantity);
        const price = Number(line.price);
        if (!Number.isFinite(quantity) || !Number.isFinite(price)) {
          return sum;
        }
        return sum + quantity * price;
      }, 0),
    [rows, lines],
  );

  function updateLine(productId: string | number, patch: Partial<LineState>) {
    const key = String(productId);
    setLines((current) => ({
      ...current,
      [key]: {
        ...(current[key] ?? { quantity: "1", cost: "", price: "" }),
        ...patch,
      },
    }));
    setLineErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function removeRow(productId: string | number) {
    const key = String(productId);
    setRemovedIds((current) => {
      const next = new Set(current);
      next.add(key);
      return next;
    });
    setLineErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function handleReview(event: React.FormEvent) {
    event.preventDefault();

    if (rows.length === 0) {
      toast.error("Add at least one product to restock");
      return;
    }

    const nextErrors: Record<string, LineErrors> = {};
    const items: PendingItem[] = [];

    for (const product of rows) {
      const key = String(product.id);
      const line = getLine(product);
      const errors: LineErrors = {};

      const quantity = Number(line.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        errors.quantity = "Enter a whole number of at least 1";
      }

      const cost = Number(line.cost);
      if (line.cost.trim() === "" || !Number.isFinite(cost) || cost < 0) {
        errors.cost = "Enter a valid cost";
      }

      const price = Number(line.price);
      if (line.price.trim() === "" || !Number.isFinite(price) || price < 0) {
        errors.price = "Enter a valid price";
      }

      if (Object.keys(errors).length > 0) {
        nextErrors[key] = errors;
        continue;
      }

      const currentQty = Number(product.stock_qty);
      items.push({
        product_id: product.id,
        name: product.name,
        quantity,
        cost,
        price,
        currentQty,
        nextQty: currentQty + quantity,
      });
    }

    setLineErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      toast.error("Fix the highlighted rows before continuing");
      return;
    }

    setPendingItems(items);
    setStep("confirm");
  }

  async function handleConfirmRestock() {
    if (pendingItems.length === 0) {
      setStep("edit");
      return;
    }

    const nameById = new Map(
      pendingItems.map((item) => [String(item.product_id), item.name]),
    );

    setIsSubmitting(true);
    const result = await restockProductsBulk({
      items: pendingItems.map((item) => ({
        product_id: item.product_id,
        quantity: item.quantity,
        cost: item.cost,
        price: item.price,
      })),
      note: note.trim() ? note.trim() : undefined,
    });
    setIsSubmitting(false);

    if (!result.success) {
      toast.error("Could not restock products", {
        description: result.error,
      });
      return;
    }

    toast.success(
      `Restocked ${result.data.length} product${result.data.length === 1 ? "" : "s"}`,
    );

    if (result.errors?.length) {
      toast.warning("Some products failed", {
        description: result.errors
          .map((error) => {
            const match = /^Product (.+):/.exec(error);
            const id = match?.[1];
            const name = id ? nameById.get(id) : undefined;
            return name ? error.replace(`Product ${id}`, name) : error;
          })
          .join(" · "),
      });
    }

    setNote("");
    setRemovedIds(new Set());
    setPendingItems([]);
    setStep("edit");
    onSuccess?.(result.data);
  }

  if (step === "confirm") {
    const trimmedNote = note.trim();
    const grandTotal = pendingItems.reduce(
      (sum, item) => sum + item.quantity * item.price,
      0,
    );

    return (
      <div className="grid gap-4">
        <div className="rounded-md border bg-muted/40 px-3 py-2 text-sm">
          <p className="font-medium">
            Review {pendingItems.length} product
            {pendingItems.length === 1 ? "" : "s"}
          </p>
          <p className="mt-1 text-muted-foreground">
            Note: {trimmedNote || "No note"}
          </p>
        </div>

        <div className="max-h-72 overflow-y-auto rounded-md border">
          <ul className="divide-y">
            {pendingItems.map((item) => (
              <li
                key={String(item.product_id)}
                className="flex items-start justify-between gap-3 px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    Stock: {item.currentQty} → {item.nextQty} · Cost:{" "}
                    {item.cost.toFixed(2)} · Price: {item.price.toFixed(2)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-medium tabular-nums">
                    +{item.quantity}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {(item.quantity * item.price).toFixed(2)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center justify-between rounded-md border bg-muted/40 px-3 py-2 text-sm">
          <p className="font-medium">Total restocked item price</p>
          <p className="font-medium tabular-nums">{grandTotal.toFixed(2)}</p>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => setStep("edit")}
          >
            Back
          </Button>
          <Button
            type="button"
            disabled={isSubmitting || pendingItems.length === 0}
            onClick={handleConfirmRestock}
          >
            {isSubmitting ? "Saving..." : "Confirm Restock"}
          </Button>
        </DialogFooter>
      </div>
    );
  }

  const errorEntries = rows
    .map((product) => ({
      product,
      errors: lineErrors[String(product.id)],
    }))
    .filter(
      (entry): entry is { product: Product; errors: LineErrors } =>
        Boolean(entry.errors) && Object.keys(entry.errors!).length > 0,
    );

  return (
    <form onSubmit={handleReview} className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="bulk_restock_note">Note (optional)</Label>
        <Textarea
          id="bulk_restock_note"
          placeholder="e.g. Grocery run Jul 15"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>

      <div className="flex items-center justify-between rounded-md border bg-muted/40 px-3 py-2 text-sm">
        <p className="font-medium">Total restocked item price</p>
        <p className="font-medium tabular-nums">
          {totalRestockValue.toFixed(2)}
        </p>
      </div>

      <div className="flex items-center gap-3 px-3">
        <div className="min-w-0 flex-1" />
        <div className="flex shrink-0 items-center gap-1.5">
          <p className="w-24 text-right text-xs text-muted-foreground">Cost</p>
          <p className="w-24 text-right text-xs text-muted-foreground">Price</p>
          <p className="w-16 text-right text-xs text-muted-foreground">Pcs</p>
          <div className="size-7 shrink-0" />
        </div>
      </div>

      <div className="max-h-96 overflow-y-auto rounded-md border">
        {rows.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">
            No products left to restock.
          </p>
        ) : (
          <ul className="divide-y">
            {rows.map((product) => {
              const line = getLine(product);
              const errors = lineErrors[String(product.id)];

              return (
                <li
                  key={String(product.id)}
                  className="flex items-center gap-3 px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {product.name}
                    </p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {[product.sku, `Qty ${product.stock_qty}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Input
                      type="number"
                      min={0}
                      step={0.01}
                      inputMode="decimal"
                      value={line.cost}
                      onChange={(event) =>
                        updateLine(product.id, { cost: event.target.value })
                      }
                      className="h-8 w-24 text-right tabular-nums"
                      aria-label={`Cost for ${product.name}`}
                      aria-invalid={Boolean(errors?.cost)}
                    />
                    <Input
                      type="number"
                      min={0}
                      step={0.01}
                      inputMode="decimal"
                      value={line.price}
                      onChange={(event) =>
                        updateLine(product.id, { price: event.target.value })
                      }
                      className="h-8 w-24 text-right tabular-nums"
                      aria-label={`Price for ${product.name}`}
                      aria-invalid={Boolean(errors?.price)}
                    />
                    <Input
                      type="number"
                      min={1}
                      step={1}
                      inputMode="numeric"
                      value={line.quantity}
                      onChange={(event) =>
                        updateLine(product.id, {
                          quantity: event.target.value,
                        })
                      }
                      className="h-8 w-16 text-right tabular-nums"
                      aria-label={`Quantity for ${product.name}`}
                      aria-invalid={Boolean(errors?.quantity)}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => removeRow(product.id)}
                      aria-label={`Remove ${product.name}`}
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

      {errorEntries.length > 0 ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          <ul className="list-inside list-disc space-y-0.5">
            {errorEntries.map(({ product, errors }) =>
              Object.values(errors).map((message, messageIndex) => (
                <li key={`${product.id}-${messageIndex}`}>
                  {product.name}: {message}
                </li>
              )),
            )}
          </ul>
        </div>
      ) : null}

      <DialogFooter>
        <Button type="submit" disabled={rows.length === 0}>
          {rows.length > 0 ? `Review ${rows.length}` : "Review"}
        </Button>
      </DialogFooter>
    </form>
  );
}
