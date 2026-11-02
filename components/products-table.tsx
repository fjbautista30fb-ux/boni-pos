"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { PackageIcon, SearchIcon } from "lucide-react";
import { toast } from "sonner";

import type { CategorySelection } from "@/components/inventory/category-rail";
import { ConfirmDialog } from "@/components/management/confirm-dialog";
import { StockStatusBadge } from "@/components/stock-status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  getStockStatus,
  STOCK_STATUS_LABEL,
  type StockStatus,
} from "@/lib/stock-status";
import { cn } from "@/lib/utils";
import { deactivateProductsBulk } from "@/server/products/deactivate-products-bulk";
import type { Product } from "@/types/product";
import type { Store } from "@/types/store";

function formatMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function matchesQuery(
  product: Product,
  query: string,
  storeName: string,
): boolean {
  if (!query) return true;

  const haystack = [
    product.name,
    product.sku ?? "",
    product.description ?? "",
    storeName,
  ]
    .join(" ")
    .toLowerCase();

  return haystack.includes(query);
}

type NameSort = "name-asc" | "name-desc";
type InventoryView = "table" | "card";
type StockStatusFilter = "all" | StockStatus;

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

function matchesStockStatus(
  product: Product,
  filter: StockStatusFilter,
): boolean {
  if (filter === "all") return true;
  return getStockStatus(product.stock_qty, product.threshold) === filter;
}

function matchesCategory(
  product: Product,
  filter: CategorySelection,
): boolean {
  if (filter === "all") return true;
  if (filter === "uncategorized") {
    return product.category_id == null;
  }
  return String(product.category_id) === filter;
}

export function ProductsTable({
  products,
  stores,
  categoryFilter = "all",
  onEdit,
  onRestock,
  onProductsDeactivated,
  selectedIds,
  onSelectedIdsChange,
  onBulkRestock,
  className,
}: {
  products: Product[];
  stores: Store[];
  categoryFilter?: CategorySelection;
  onEdit?: (product: Product) => void;
  onRestock?: (product: Product) => void;
  onProductsDeactivated?: (ids: (string | number)[]) => void;
  selectedIds?: Set<string>;
  onSelectedIdsChange?: (ids: Set<string>) => void;
  onBulkRestock?: (products: Product[]) => void;
  className?: string;
}) {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [nameSort, setNameSort] = useState<NameSort>("name-asc");
  const [stockFilter, setStockFilter] = useState<StockStatusFilter>("all");
  const [view, setView] = useState<InventoryView>("card");
  const [bulkRemoveConfirmOpen, setBulkRemoveConfirmOpen] = useState(false);

  const selection = selectedIds ?? new Set<string>();
  // View-only callers (admin) pass no handlers, so hide the controls that need them.
  const selectable = Boolean(onSelectedIdsChange);
  const hasActions = Boolean(onEdit || onRestock);

  const storeNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const store of stores) {
      map.set(String(store.id), store.store_name);
    }
    return map;
  }, [stores]);

  const query = deferredSearch.trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    const filtered = products.filter((product) => {
      if (!matchesCategory(product, categoryFilter)) return false;
      if (!matchesStockStatus(product, stockFilter)) return false;
      if (!query) return true;
      const storeName =
        storeNameById.get(String(product.store_id)) ??
        String(product.store_id);
      return matchesQuery(product, query, storeName);
    });

    return sortByName(filtered, nameSort);
  }, [products, query, storeNameById, nameSort, stockFilter, categoryFilter]);

  const selectedProducts = useMemo(
    () => products.filter((product) => selection.has(String(product.id))),
    [products, selection],
  );

  const allFilteredSelected =
    filteredProducts.length > 0 &&
    filteredProducts.every((product) => selection.has(String(product.id)));

  function toggleRowSelected(product: Product, checked: boolean) {
    if (!onSelectedIdsChange) return;
    const next = new Set(selection);
    const key = String(product.id);
    if (checked) {
      next.add(key);
    } else {
      next.delete(key);
    }
    onSelectedIdsChange(next);
  }

  function toggleSelectAllFiltered(checked: boolean) {
    if (!onSelectedIdsChange) return;
    const next = new Set(selection);
    for (const product of filteredProducts) {
      const key = String(product.id);
      if (checked) {
        next.add(key);
      } else {
        next.delete(key);
      }
    }
    onSelectedIdsChange(next);
  }

  function clearSelection() {
    onSelectedIdsChange?.(new Set());
  }

  async function confirmBulkRemove() {
    if (selectedProducts.length === 0) return;

    const result = await deactivateProductsBulk({
      ids: selectedProducts.map((product) => product.id),
    });

    if (!result.success) {
      toast.error("Could not remove products", {
        description: result.error,
      });
      return;
    }

    toast.success(
      `Removed ${result.data.length} product${result.data.length === 1 ? "" : "s"}`,
    );
    onProductsDeactivated?.(result.data);
    clearSelection();
  }

  const emptyMessage =
    products.length === 0
      ? "No inventory items found."
      : categoryFilter !== "all" || stockFilter !== "all" || search.trim()
        ? "No inventory items match your filters."
        : "No inventory items found.";
  const showEmpty = products.length === 0 || filteredProducts.length === 0;

  return (
    <>
      <div className={cn("flex flex-col gap-4 px-4 lg:px-6", className)}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-0 flex-1 max-w-md">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, SKU, store..."
              aria-label="Search inventory"
              className="pl-6"
            />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <select
              value={stockFilter}
              onChange={(event) =>
                setStockFilter(event.target.value as StockStatusFilter)
              }
              aria-label="Filter inventory by stock status"
              className="h-8 w-auto border border-transparent border-b-input bg-transparent py-1 text-xs text-muted-foreground outline-none focus-visible:border-b-ring"
            >
              <option value="all">All</option>
              <option value="available">{STOCK_STATUS_LABEL.available}</option>
              <option value="low_stock">{STOCK_STATUS_LABEL.low_stock}</option>
              <option value="out_of_stock">
                {STOCK_STATUS_LABEL.out_of_stock}
              </option>
            </select>
            <select
              value={nameSort}
              onChange={(event) =>
                setNameSort(event.target.value as NameSort)
              }
              aria-label="Sort inventory by name"
              className="h-8 w-auto border border-transparent border-b-input bg-transparent py-1 text-xs text-muted-foreground outline-none focus-visible:border-b-ring"
            >
              <option value="name-asc">A–Z</option>
              <option value="name-desc">Z–A</option>
            </select>
            <select
              value={view}
              onChange={(event) =>
                setView(event.target.value as InventoryView)
              }
              aria-label="Inventory layout"
              className="h-8 w-auto border border-transparent border-b-input bg-transparent py-1 text-xs text-muted-foreground outline-none focus-visible:border-b-ring"
            >
              <option value="table">Table</option>
              <option value="card">Cards</option>
            </select>
          </div>
        </div>

        {view === "table" && selectedProducts.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/40 px-3 py-2">
            <p className="text-sm font-medium">
              {selectedProducts.length} selected
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => clearSelection()}
              >
                Clear
              </Button>
              {onBulkRestock ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => onBulkRestock(selectedProducts)}
                >
                  Bulk Restock
                </Button>
              ) : null}
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => setBulkRemoveConfirmOpen(true)}
              >
                Remove
              </Button>
            </div>
          </div>
        ) : null}

        {showEmpty ? (
          <p className="py-16 text-center text-muted-foreground">
            {emptyMessage}
          </p>
        ) : view === "card" ? (
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 2xl:grid-cols-7">
            {filteredProducts.map((product) => {
              const storeName =
                storeNameById.get(String(product.store_id)) ??
                String(product.store_id);

              return (
                <Card
                  key={product.id}
                  size="sm"
                  className="gap-0 py-0 [--card-spacing:--spacing(1.5)] sm:[--card-spacing:--spacing(2.5)]"
                >
                  <div className="flex aspect-square items-center justify-center overflow-hidden bg-muted sm:aspect-4/3">
                    {product.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- remote Supabase Storage URL
                      <img
                        src={product.image_url}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      <>
                        <PackageIcon
                          className="size-4 text-muted-foreground/50 sm:size-6"
                          aria-hidden
                        />
                        <span className="sr-only">Product image placeholder</span>
                      </>
                    )}
                  </div>

                  <CardHeader className="gap-0 pt-1.5 sm:gap-0.5 sm:pt-2">
                    <CardTitle className="line-clamp-1 text-[11px] font-semibold leading-snug normal-case tracking-normal sm:text-sm">
                      {product.name}
                    </CardTitle>
                    <CardDescription className="hidden line-clamp-1 text-[11px] sm:block">
                      {[product.sku, storeName].filter(Boolean).join(" · ")}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-1 pb-1.5 sm:space-y-1.5 sm:pb-2">
                    <div className="flex items-baseline justify-between gap-1 sm:gap-2">
                      <p className="text-xs font-semibold tabular-nums sm:text-sm">
                        {formatMoney(product.price)}
                      </p>
                      <p className="text-[10px] text-muted-foreground tabular-nums sm:text-[11px]">
                        Qty {product.stock_qty}
                      </p>
                    </div>
                    <div className="hidden items-center justify-between gap-2 sm:flex">
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        Cost: {formatMoney(product.cost)}
                      </p>
                      <StockStatusBadge
                        stockQty={product.stock_qty}
                        threshold={product.threshold}
                      />
                    </div>
                    <div className="sm:hidden">
                      <StockStatusBadge
                        stockQty={product.stock_qty}
                        threshold={product.threshold}
                      />
                    </div>
                  </CardContent>

                  <CardFooter className="flex-col items-stretch gap-1 border-t py-1.5 sm:gap-1.5 sm:py-2">
                    {onRestock ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-6 w-full px-1.5 text-[10px] sm:h-7 sm:px-2 sm:text-[11px]"
                        onClick={() => onRestock(product)}
                      >
                        Restock
                      </Button>
                    ) : null}
                    {onEdit ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-6 w-full px-1.5 text-[10px] sm:h-7 sm:px-2 sm:text-[11px]"
                        onClick={() => onEdit(product)}
                      >
                        Edit
                      </Button>
                    ) : null}
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {selectable ? (
                  <TableHead className="h-12 w-10 px-3">
                    <Checkbox
                      checked={allFilteredSelected}
                      onCheckedChange={(checked) =>
                        toggleSelectAllFiltered(checked === true)
                      }
                      aria-label="Select all visible products"
                    />
                  </TableHead>
                ) : null}
                <TableHead className="h-12 px-3">Product</TableHead>
                <TableHead className="hidden h-12 px-3 sm:table-cell">
                  SKU
                </TableHead>
                <TableHead className="hidden h-12 px-3 md:table-cell">
                  Store
                </TableHead>
                <TableHead className="h-12 px-3 text-right">Price</TableHead>
                <TableHead className="hidden h-12 px-3 text-right md:table-cell">
                  Cost
                </TableHead>
                <TableHead className="hidden h-12 px-3 text-right sm:table-cell">
                  Qty
                </TableHead>
                <TableHead className="hidden h-12 px-3 lg:table-cell">
                  Status
                </TableHead>
                {hasActions ? (
                  <TableHead className="h-12 w-40 px-3 text-right">
                    Actions
                  </TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProducts.map((product) => {
                const storeName =
                  storeNameById.get(String(product.store_id)) ??
                  String(product.store_id);

                return (
                  <TableRow key={product.id}>
                    {selectable ? (
                      <TableCell className="px-3 py-3">
                        <Checkbox
                          checked={selection.has(String(product.id))}
                          onCheckedChange={(checked) =>
                            toggleRowSelected(product, checked === true)
                          }
                          aria-label={`Select ${product.name}`}
                        />
                      </TableCell>
                    ) : null}
                    <TableCell className="px-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {product.name}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 sm:hidden">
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
                      </div>
                    </TableCell>
                    <TableCell className="hidden px-3 py-3 text-muted-foreground sm:table-cell">
                      {product.sku ?? "—"}
                    </TableCell>
                    <TableCell className="hidden max-w-40 truncate px-3 py-3 text-muted-foreground md:table-cell">
                      {storeName}
                    </TableCell>
                    <TableCell className="px-3 py-3 text-right font-medium tabular-nums">
                      {formatMoney(product.price)}
                    </TableCell>
                    <TableCell className="hidden px-3 py-3 text-right tabular-nums text-muted-foreground md:table-cell">
                      {formatMoney(product.cost)}
                    </TableCell>
                    <TableCell className="hidden px-3 py-3 text-right tabular-nums text-muted-foreground sm:table-cell">
                      {product.stock_qty}
                    </TableCell>
                    <TableCell className="hidden px-3 py-3 lg:table-cell">
                      <StockStatusBadge
                        stockQty={product.stock_qty}
                        threshold={product.threshold}
                      />
                    </TableCell>
                    {hasActions ? (
                    <TableCell className="px-3 py-3">
                      <div className="flex justify-end gap-1.5">
                        {onRestock ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={() => onRestock(product)}
                          >
                            Restock
                          </Button>
                        ) : null}
                        {onEdit ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={() => onEdit(product)}
                          >
                            Edit
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                    ) : null}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      <ConfirmDialog
        open={bulkRemoveConfirmOpen}
        onOpenChange={setBulkRemoveConfirmOpen}
        title="Remove selected products?"
        description={`Deactivate ${selectedProducts.length} product${selectedProducts.length === 1 ? "" : "s"}? They will be hidden from inventory and POS. This can be reversed later in the database.`}
        confirmLabel="Remove"
        destructive
        onConfirm={confirmBulkRemove}
      />
    </>
  );
}
