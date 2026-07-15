"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { SearchIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { restockProductsBulk } from "@/server/products/restock-products-bulk";
import type { Product } from "@/types/product";

type LineState = {
  selected: boolean;
  quantity: string;
};

type PendingItem = {
  product_id: string | number;
  name: string;
  quantity: number;
  currentQty: number;
  nextQty: number;
};

function matchesProduct(product: Product, query: string) {
  if (!query) return true;
  const haystack = [product.name, product.sku ?? ""].join(" ").toLowerCase();
  return haystack.includes(query);
}

export function BulkRestockForm({
  products,
  onSuccess,
}: {
  products: Product[];
  onSuccess?: (products: Product[]) => void;
}) {
  const [step, setStep] = useState<"select" | "confirm">("select");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<Record<string, LineState>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const query = deferredSearch.trim().toLowerCase();

  const sortedProducts = useMemo(() => {
    const filtered = !query
      ? products
      : products.filter((product) => matchesProduct(product, query));
    return [...filtered].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );
  }, [products, query]);

  const pendingItems = useMemo((): PendingItem[] => {
    const items: PendingItem[] = [];
    for (const product of products) {
      const line = lines[String(product.id)];
      if (!line?.selected) continue;
      const quantity = Number(line.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) continue;
      const currentQty = Number(product.stock_qty);
      items.push({
        product_id: product.id,
        name: product.name,
        quantity,
        currentQty,
        nextQty: currentQty + quantity,
      });
    }
    items.sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );
    return items;
  }, [products, lines]);

  function getLine(productId: string | number): LineState {
    return lines[String(productId)] ?? { selected: false, quantity: "" };
  }

  function updateLine(productId: string | number, patch: Partial<LineState>) {
    const key = String(productId);
    setLines((current) => {
      const prev = current[key] ?? { selected: false, quantity: "" };
      return {
        ...current,
        [key]: { ...prev, ...patch },
      };
    });
  }

  function toggleSelected(productId: string | number, selected: boolean) {
    setLines((current) => {
      const key = String(productId);
      const prev = current[key] ?? { selected: false, quantity: "" };
      return {
        ...current,
        [key]: {
          selected,
          quantity: selected ? prev.quantity || "1" : prev.quantity,
        },
      };
    });
  }

  function handleReview(event: React.FormEvent) {
    event.preventDefault();
    if (pendingItems.length === 0) {
      toast.error("Select products and enter quantities to restock");
      return;
    }
    setStep("confirm");
  }

  async function handleConfirmRestock() {
    if (pendingItems.length === 0) {
      toast.error("Select products and enter quantities to restock");
      setStep("select");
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

    setLines({});
    setNote("");
    setSearch("");
    setStep("select");
    onSuccess?.(result.data);
  }

  if (step === "confirm") {
    const trimmedNote = note.trim();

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
                    Stock: {item.currentQty} → {item.nextQty}
                  </p>
                </div>
                <p className="shrink-0 text-sm font-medium tabular-nums">
                  +{item.quantity}
                </p>
              </li>
            ))}
          </ul>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => setStep("select")}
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

      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search name or SKU"
          className="pl-8"
          aria-label="Search products"
        />
      </div>

      <div className="max-h-72 overflow-y-auto rounded-md border">
        {sortedProducts.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">
            No products match your search.
          </p>
        ) : (
          <ul className="divide-y">
            {sortedProducts.map((product) => {
              const line = getLine(product.id);
              const id = String(product.id);

              return (
                <li
                  key={id}
                  className="flex items-center gap-3 px-3 py-2.5"
                >
                  <Checkbox
                    checked={line.selected}
                    onCheckedChange={(checked) =>
                      toggleSelected(product.id, checked === true)
                    }
                    aria-label={`Select ${product.name}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{product.name}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {[product.sku, `Qty ${product.stock_qty}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    disabled={!line.selected}
                    value={line.selected ? line.quantity : ""}
                    onChange={(event) =>
                      updateLine(product.id, {
                        selected: true,
                        quantity: event.target.value,
                      })
                    }
                    className="h-8 w-20 text-right tabular-nums"
                    aria-label={`Quantity for ${product.name}`}
                    placeholder="0"
                  />
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <DialogFooter>
        <Button
          type="submit"
          disabled={pendingItems.length === 0}
        >
          {pendingItems.length > 0
            ? `Review ${pendingItems.length}`
            : "Review"}
        </Button>
      </DialogFooter>
    </form>
  );
}
