"use client";

import {
  useDeferredValue,
  useMemo,
  useState,
  type KeyboardEvent,
} from "react";
import { ScanBarcodeIcon, SearchIcon } from "lucide-react";
import { toast } from "sonner";

import { BarcodeScannerDialog } from "@/components/barcode/barcode-scanner-dialog";
import { StockStatusBadge } from "@/components/stock-status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getStockStatus } from "@/lib/stock-status";
import type { Product } from "@/types/product";

function formatMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function matchesQuery(product: Product, query: string): boolean {
  if (!query) return true;

  const haystack = [product.name, product.sku ?? "", product.description ?? ""]
    .join(" ")
    .toLowerCase();

  return haystack.includes(query);
}

function findByExactSku(products: Product[], code: string): Product | undefined {
  const normalized = code.toLowerCase();
  return products.find((product) => {
    const sku = product.sku?.trim();
    if (!sku) return false;
    return sku.toLowerCase() === normalized;
  });
}

type NameSort = "name-asc" | "name-desc";

function sortByName(products: Product[], sort: NameSort) {
  const sorted = [...products];
  sorted.sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );
  if (sort === "name-desc") {
    sorted.reverse();
  }
  return sorted;
}

export function PosProductList({
  products,
  onAddProduct,
}: {
  products: Product[];
  onAddProduct?: (product: Product) => void;
}) {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [nameSort, setNameSort] = useState<NameSort>("name-asc");
  const [scanOpen, setScanOpen] = useState(false);

  const query = deferredSearch.trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    const filtered = !query
      ? products
      : products.filter((product) => matchesQuery(product, query));

    return sortByName(filtered, nameSort);
  }, [products, query, nameSort]);

  function handleScanOrSearchKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
  ) {
    if (event.key !== "Enter") return;

    event.preventDefault();

    const code = search.trim();
    if (!code) return;

    setSearch("");
    addByCode(code);
  }

  /** Adds the product whose SKU matches a typed, USB-scanned or camera-scanned code. */
  function addByCode(code: string) {
    if (!onAddProduct) return;

    const match = findByExactSku(products, code);

    if (!match) {
      toast.error("No product for this barcode", {
        description: code,
      });
      return;
    }

    if (getStockStatus(match.stock_qty, match.threshold) === "out_of_stock") {
      toast.error("Out of stock", {
        description: match.name,
      });
      return;
    }

    onAddProduct(match);
    toast.success("Added to cart", {
      description: match.name,
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="relative min-w-0 flex-1 max-w-md">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={handleScanOrSearchKeyDown}
            placeholder="Search or scan SKU…"
            aria-label="Search or scan product SKU"
            className="pl-6"
            autoFocus
          />
        </div>
        {onAddProduct ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setScanOpen(true)}
          >
            <ScanBarcodeIcon data-icon="inline-start" />
            Scan
          </Button>
        ) : null}
        <select
          value={nameSort}
          onChange={(event) => setNameSort(event.target.value as NameSort)}
          aria-label="Sort products by name"
          className="h-8 w-auto shrink-0 border border-transparent border-b-input bg-transparent py-1 text-xs text-muted-foreground outline-none focus-visible:border-b-ring"
        >
          <option value="name-asc">A–Z</option>
          <option value="name-desc">Z–A</option>
        </select>
      </div>

      <BarcodeScannerDialog
        open={scanOpen}
        onOpenChange={setScanOpen}
        onDetect={addByCode}
        description="Scan product barcodes to add them to the cart. Keep scanning, then tap Done."
      />

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="h-14 px-4 lg:h-12 lg:px-3">Product</TableHead>
            <TableHead className="hidden h-14 px-4 sm:table-cell lg:h-12 lg:px-3">
              SKU
            </TableHead>
            <TableHead className="h-14 px-4 text-right lg:h-12 lg:px-3">
              Price
            </TableHead>
            <TableHead className="hidden h-14 px-4 text-right md:table-cell lg:h-12 lg:px-3">
              Qty
            </TableHead>
            <TableHead className="hidden h-14 w-24 px-4 lg:table-cell lg:h-12 lg:px-3">
              Status
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {products.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={5}
                className="h-24 text-center text-muted-foreground"
              >
                No products found.
              </TableCell>
            </TableRow>
          ) : filteredProducts.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={5}
                className="h-24 text-center text-muted-foreground"
              >
                No products match “{search.trim()}”.
              </TableCell>
            </TableRow>
          ) : (
            filteredProducts.map((product) => {
              const isOutOfStock =
                getStockStatus(product.stock_qty, product.threshold) ===
                "out_of_stock";

              return (
                <TableRow
                  key={product.id}
                  className={
                    onAddProduct && !isOutOfStock
                      ? "cursor-pointer active:bg-muted/70 lg:active:bg-transparent"
                      : isOutOfStock
                        ? "opacity-60"
                        : undefined
                  }
                  onClick={
                    onAddProduct && !isOutOfStock
                      ? () => onAddProduct(product)
                      : undefined
                  }
                >
                  <TableCell className="h-16 px-4 py-4 lg:h-auto lg:px-3 lg:py-3">
                    <div className="min-w-0">
                      <p className="truncate text-base font-medium lg:text-sm">
                        {product.name}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5 sm:hidden">
                        <p className="truncate text-xs text-muted-foreground">
                          {[product.sku, `Qty ${product.stock_qty}`]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        <StockStatusBadge
                          stockQty={product.stock_qty}
                          threshold={product.threshold}
                        />
                      </div>
                      {product.description ? (
                        <p className="hidden truncate text-xs text-muted-foreground sm:block">
                          {product.description}
                        </p>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="hidden h-16 px-4 py-4 text-muted-foreground sm:table-cell lg:h-auto lg:px-3 lg:py-3">
                    {product.sku ?? "—"}
                  </TableCell>
                  <TableCell className="h-16 px-4 py-4 text-right text-base font-medium tabular-nums lg:h-auto lg:px-3 lg:py-3 lg:text-sm">
                    {formatMoney(product.price)}
                  </TableCell>
                  <TableCell className="hidden h-16 px-4 py-4 text-right tabular-nums text-muted-foreground md:table-cell lg:h-auto lg:px-3 lg:py-3">
                    {product.stock_qty}
                  </TableCell>
                  <TableCell className="hidden h-16 px-4 py-4 lg:table-cell lg:h-auto lg:px-3 lg:py-3">
                    <StockStatusBadge
                      stockQty={product.stock_qty}
                      threshold={product.threshold}
                    />
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}
