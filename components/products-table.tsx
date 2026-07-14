"use client";

import { useDeferredValue, useMemo, useState } from "react";
import {
  LayoutGridIcon,
  ListIcon,
  PackageIcon,
  SearchIcon,
} from "lucide-react";
import { toast } from "sonner";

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
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { deleteProduct } from "@/server/products/delete-product";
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

export function ProductsTable({
  products,
  stores,
  onEdit,
  onProductDeleted,
}: {
  products: Product[];
  stores: Store[];
  onEdit?: (product: Product) => void;
  onProductDeleted?: (id: Product["id"]) => void;
}) {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [nameSort, setNameSort] = useState<NameSort>("name-asc");
  const [view, setView] = useState<InventoryView>("table");
  const [pendingId, setPendingId] = useState<Product["id"] | null>(null);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  const storeNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const store of stores) {
      map.set(String(store.id), store.store_name);
    }
    return map;
  }, [stores]);

  const query = deferredSearch.trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    const filtered = !query
      ? products
      : products.filter((product) => {
          const storeName =
            storeNameById.get(String(product.store_id)) ??
            String(product.store_id);
          return matchesQuery(product, query, storeName);
        });

    return sortByName(filtered, nameSort);
  }, [products, query, storeNameById, nameSort]);

  async function confirmDelete() {
    if (!productToDelete) return;

    const row = productToDelete;
    setPendingId(row.id);

    const result = await deleteProduct({ id: row.id });

    setPendingId(null);

    if (!result.success) {
      toast.error("Could not delete product", {
        description: result.error,
      });
      return;
    }

    toast.success("Product deleted", {
      description: row.name,
    });
    onProductDeleted?.(row.id);
  }

  const emptyMessage =
    products.length === 0
      ? "No inventory items found."
      : `No inventory items match “${search.trim()}”.`;
  const showEmpty = products.length === 0 || filteredProducts.length === 0;

  return (
    <>
      <div className="flex flex-col gap-4 px-4 lg:px-6">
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
            <ToggleGroup
              value={[view]}
              onValueChange={(values) => {
                const next = values[0];
                if (next === "table" || next === "card") setView(next);
              }}
              spacing={0}
              size="sm"
              aria-label="Inventory layout"
              className="gap-0 rounded-none bg-muted p-1"
            >
              <ToggleGroupItem
                value="table"
                aria-label="List view"
                className="rounded-none px-2 text-muted-foreground shadow-none hover:bg-transparent hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm data-pressed:bg-background data-pressed:text-foreground data-pressed:shadow-sm"
              >
                <ListIcon className="size-4" />
              </ToggleGroupItem>
              <ToggleGroupItem
                value="card"
                aria-label="Card view"
                className="rounded-none px-2 text-muted-foreground shadow-none hover:bg-transparent hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm data-pressed:bg-background data-pressed:text-foreground data-pressed:shadow-sm"
              >
                <LayoutGridIcon className="size-4" />
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        </div>

        {showEmpty ? (
          <p className="py-16 text-center text-muted-foreground">
            {emptyMessage}
          </p>
        ) : view === "card" ? (
          <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filteredProducts.map((product) => {
              const storeName =
                storeNameById.get(String(product.store_id)) ??
                String(product.store_id);
              const isDeleting = pendingId === product.id;

              return (
                <Card
                  key={product.id}
                  size="sm"
                  className="gap-0 py-0 [--card-spacing:--spacing(3)]"
                >
                  <div className="flex aspect-square items-center justify-center bg-muted">
                    <PackageIcon
                      className="size-8 text-muted-foreground/50 sm:size-10"
                      aria-hidden
                    />
                    <span className="sr-only">Product image placeholder</span>
                  </div>

                  <CardHeader className="gap-0.5 pt-2.5">
                    <CardTitle className="line-clamp-1 text-sm font-semibold normal-case tracking-normal sm:text-base">
                      {product.name}
                    </CardTitle>
                    <CardDescription className="line-clamp-1 text-xs">
                      {[product.sku, storeName].filter(Boolean).join(" · ")}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-0.5 pb-1.5">
                    {product.description ? (
                      <p className="line-clamp-1 text-xs text-muted-foreground">
                        {product.description}
                      </p>
                    ) : null}
                    <div className="flex items-baseline justify-between gap-1 pt-0.5">
                      <p className="text-sm font-semibold tabular-nums sm:text-base">
                        {formatMoney(product.price)}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        Qty {product.stock_qty}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        Cost: {formatMoney(product.cost)}
                      </p>
                      <StockStatusBadge
                        stockQty={product.stock_qty}
                        threshold={product.threshold}
                      />
                    </div>
                  </CardContent>

                  <CardFooter className="justify-end gap-1.5 border-t py-2">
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
                    <Button
                      variant="destructive"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      disabled={isDeleting}
                      onClick={() => setProductToDelete(product)}
                    >
                      {isDeleting ? "..." : "Delete"}
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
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
                <TableHead className="h-12 w-28 px-3 text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProducts.map((product) => {
                const storeName =
                  storeNameById.get(String(product.store_id)) ??
                  String(product.store_id);
                const isDeleting = pendingId === product.id;

                return (
                  <TableRow key={product.id}>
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
                    <TableCell className="px-3 py-3">
                      <div className="flex justify-end gap-1.5">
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
                        <Button
                          variant="destructive"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          disabled={isDeleting}
                          onClick={() => setProductToDelete(product)}
                        >
                          {isDeleting ? "..." : "Delete"}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(productToDelete)}
        onOpenChange={(open) => {
          if (!open) setProductToDelete(null);
        }}
        title="Delete product?"
        description={`Permanently delete "${productToDelete?.name ?? ""}"? This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onConfirm={confirmDelete}
      />
    </>
  );
}
