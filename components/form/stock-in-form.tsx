"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ScanBarcodeIcon, SearchIcon, XIcon } from "lucide-react";
import { toast } from "sonner";

import { BarcodeScannerDialog } from "@/components/barcode/barcode-scanner-dialog";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { createStockInBulk } from "@/server/stock-in/create-stock-in-bulk";
import type { Product } from "@/types/product";
import type { StockInListItem } from "@/types/stock-in";

type StagedLine = {
  productId: string;
  name: string;
  unitCost: string;
  qty: string;
};

function todayDateInputValue() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function StockInForm({
  products,
  onSuccess,
  onCancel,
}: {
  products: Product[];
  onSuccess?: (rows: StockInListItem[]) => void;
  onCancel?: () => void;
}) {
  const [stockInDate, setStockInDate] = useState(todayDateInputValue);
  const [search, setSearch] = useState("");
  const [staged, setStaged] = useState<StagedLine[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);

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

  /** A camera-scanned code: stage the product with that exact SKU, or search for it. */
  function handleScannedCode(code: string) {
    const match = products.find(
      (product) => product.sku?.trim().toLowerCase() === code.toLowerCase(),
    );
    if (!match) {
      setSearch(code);
      toast.error("No product for this barcode", { description: code });
      return;
    }
    if (stagedIds.has(String(match.id))) {
      toast.info("Already on the list", { description: match.name });
      return;
    }
    handleSelectProduct(match);
    toast.success("Added to stock in", { description: match.name });
  }

  function handleSelectProduct(product: Product) {
    const id = String(product.id);
    if (stagedIds.has(id)) return;

    setStaged((current) => [
      ...current,
      {
        productId: id,
        name: product.name,
        unitCost: String(Number(product.cost)),
        qty: "",
      },
    ]);
  }

  function updateLine(
    productId: string,
    patch: Partial<Pick<StagedLine, "unitCost" | "qty">>,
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

    if (!/^\d{4}-\d{2}-\d{2}$/.test(stockInDate)) {
      toast.error("Enter a valid date");
      return;
    }

    const lines: {
      product_id: string;
      qty: number;
      unit_cost: number;
    }[] = [];

    for (const line of staged) {
      const qty =
        line.qty.trim() === "" ? Number.NaN : Number(line.qty);
      const unitCost =
        line.unitCost.trim() === "" ? Number.NaN : Number(line.unitCost);

      if (line.qty.trim() === "") {
        continue;
      }

      if (!Number.isInteger(qty) || qty < 1) {
        toast.error(`Invalid qty for ${line.name}`);
        return;
      }

      if (!Number.isFinite(unitCost) || unitCost < 0) {
        toast.error(`Invalid cost for ${line.name}`);
        return;
      }

      lines.push({
        product_id: line.productId,
        qty,
        unit_cost: unitCost,
      });
    }

    if (lines.length === 0) {
      toast.error("Enter quantity for at least one product");
      return;
    }

    setSubmitting(true);
    try {
      const result = await createStockInBulk({
        stock_in_date: stockInDate,
        lines,
      });

      if (!result.success) {
        toast.error("Could not save stock in", {
          description: result.error,
        });
        return;
      }

      toast.success(
        `Saved ${result.data.length} stock in ${result.data.length === 1 ? "record" : "records"}`,
      );
      setStaged([]);
      setSearch("");
      setStockInDate(todayDateInputValue());
      onSuccess?.(result.data);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <div className="grid gap-2 sm:max-w-56">
        <Label htmlFor="stock_in_date">Date</Label>
        <Input
          id="stock_in_date"
          type="date"
          value={stockInDate}
          onChange={(event) => setStockInDate(event.target.value)}
          required
        />
      </div>

      <BarcodeScannerDialog
        open={scanOpen}
        onOpenChange={setScanOpen}
        onDetect={handleScannedCode}
        description="Scan product barcodes to add them to this stock in. Keep scanning, then tap Done."
      />

      <div className="grid h-80 gap-3 overflow-hidden md:grid-cols-[1fr_2fr]">
        <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-md border">
          <div className="flex shrink-0 items-center gap-1.5 border-b p-2">
            <div className="relative min-w-0 flex-1">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search products"
                aria-label="Search products"
                className="h-8 pl-8"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Scan barcode"
              onClick={() => setScanOpen(true)}
            >
              <ScanBarcodeIcon />
            </Button>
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
                const qty =
                  line.qty.trim() === "" ? Number.NaN : Number(line.qty);
                const unitCost =
                  line.unitCost.trim() === ""
                    ? Number.NaN
                    : Number(line.unitCost);
                const total =
                  Number.isFinite(qty) && Number.isFinite(unitCost)
                    ? qty * unitCost
                    : null;

                return (
                  <li
                    key={line.productId}
                    className="grid gap-2 p-3 sm:grid-cols-[minmax(0,1.4fr)_5.5rem_5rem_5.5rem_auto] sm:items-end"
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
                      <Label
                        htmlFor={`unit-cost-${line.productId}`}
                        className="text-xs"
                      >
                        Cost
                      </Label>
                      <Input
                        id={`unit-cost-${line.productId}`}
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="0.01"
                        value={line.unitCost}
                        onChange={(event) =>
                          updateLine(line.productId, {
                            unitCost: event.target.value,
                          })
                        }
                        className="h-8"
                      />
                    </div>
                    <div className="grid gap-1">
                      <Label
                        htmlFor={`qty-${line.productId}`}
                        className="text-xs"
                      >
                        Qty
                      </Label>
                      <Input
                        id={`qty-${line.productId}`}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        step={1}
                        value={line.qty}
                        onChange={(event) =>
                          updateLine(line.productId, {
                            qty: event.target.value,
                          })
                        }
                        className="h-8"
                      />
                    </div>
                    <div className="grid gap-1">
                      <span className="text-xs text-muted-foreground">
                        Total
                      </span>
                      <p className="flex h-8 items-center text-sm tabular-nums">
                        {total == null ? "—" : formatMoney(total)}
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
          {submitting ? "Saving..." : "Save Stock In"}
        </Button>
      </DialogFooter>
    </form>
  );
}
