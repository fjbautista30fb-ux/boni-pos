"use client";

import { useDeferredValue, useMemo, useState } from "react";
import {
  LayoutGridIcon,
  ListIcon,
  PackageIcon,
  SearchIcon,
} from "lucide-react";

import { ManagementModal } from "@/components/management/management-modal";
import { StockStatusBadge } from "@/components/stock-status-badge";
import {
  Card,
  CardContent,
  CardDescription,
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
import type { PublicCatalogProduct } from "@/types/catalog";

function formatMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function matchesQuery(product: PublicCatalogProduct, query: string): boolean {
  if (!query) return true;

  const haystack = [product.name, product.description ?? ""]
    .join(" ")
    .toLowerCase();

  return haystack.includes(query);
}

type NameSort = "name-asc" | "name-desc";
type CatalogView = "table" | "card";

function sortByName(products: PublicCatalogProduct[], sort: NameSort) {
  const sorted = [...products];
  sorted.sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );
  if (sort === "name-desc") {
    sorted.reverse();
  }
  return sorted;
}

export function PublicCatalog({
  storeName,
  products,
}: {
  storeName: string;
  products: PublicCatalogProduct[];
}) {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [nameSort, setNameSort] = useState<NameSort>("name-asc");
  const [view, setView] = useState<CatalogView>("card");
  const [selected, setSelected] = useState<PublicCatalogProduct | null>(null);

  const query = deferredSearch.trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    const filtered = !query
      ? products
      : products.filter((product) => matchesQuery(product, query));

    return sortByName(filtered, nameSort);
  }, [products, query, nameSort]);

  const emptyMessage =
    products.length === 0
      ? "No items available right now."
      : `No items match “${search.trim()}”.`;
  const showEmpty = products.length === 0 || filteredProducts.length === 0;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6">
      <header className="space-y-1">
        <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
          Available items
        </p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {storeName}
        </h1>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="relative min-w-0 flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search items..."
            aria-label="Search catalog"
            className="h-11 pl-9 text-base sm:h-9 sm:text-sm"
          />
        </div>
        <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
          <select
            value={nameSort}
            onChange={(event) => setNameSort(event.target.value as NameSort)}
            aria-label="Sort catalog by name"
            className="h-9 w-auto border border-transparent border-b-input bg-transparent py-1 text-sm text-muted-foreground outline-none focus-visible:border-b-ring"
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
            aria-label="Catalog layout"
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
        <p className="py-16 text-center text-muted-foreground">{emptyMessage}</p>
      ) : view === "card" ? (
        <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">
          {filteredProducts.map((product) => (
            <Card
              key={product.id}
              size="sm"
              role="button"
              tabIndex={0}
              onClick={() => setSelected(product)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setSelected(product);
                }
              }}
              className="min-w-0 cursor-pointer gap-0 overflow-hidden py-0 [--card-spacing:--spacing(3)] transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <div className="flex aspect-square items-center justify-center overflow-hidden bg-muted">
                {product.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- remote Supabase Storage URL
                  <img
                    src={product.image_url}
                    alt=""
                    className="size-full object-cover"
                  />
                ) : (
                  <PackageIcon
                    className="size-8 text-muted-foreground/50 sm:size-10"
                    aria-hidden
                  />
                )}
                <span className="sr-only">View {product.name} details</span>
              </div>

              <CardHeader className="min-w-0 gap-0.5 overflow-hidden pt-2.5">
                <CardTitle className="truncate text-sm font-semibold normal-case tracking-normal sm:text-base">
                  {product.name}
                </CardTitle>
                {product.description ? (
                  <CardDescription className="truncate text-xs">
                    {product.description}
                  </CardDescription>
                ) : null}
              </CardHeader>

              <CardContent className="flex min-w-0 items-center justify-between gap-2 overflow-hidden pb-3">
                <p className="min-w-0 truncate text-sm font-semibold tabular-nums sm:text-base">
                  {formatMoney(product.price)}
                </p>
                <StockStatusBadge
                  status={product.status}
                  className="shrink-0"
                />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="h-12 px-3">Item</TableHead>
              <TableHead className="h-12 px-3 text-right">Price</TableHead>
              <TableHead className="hidden h-12 px-3 sm:table-cell">
                Status
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredProducts.map((product) => (
              <TableRow
                key={product.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelected(product)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelected(product);
                  }
                }}
                className="cursor-pointer"
              >
                <TableCell className="px-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{product.name}</p>
                    {product.description ? (
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {product.description}
                      </p>
                    ) : null}
                    <div className="mt-1 sm:hidden">
                      <StockStatusBadge status={product.status} />
                    </div>
                  </div>
                </TableCell>
                <TableCell className="px-3 py-3 text-right font-medium tabular-nums">
                  {formatMoney(product.price)}
                </TableCell>
                <TableCell className="hidden px-3 py-3 sm:table-cell">
                  <StockStatusBadge status={product.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <ManagementModal
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title="Item details"
      >
        {selected ? (
          <div className="space-y-4">
            <div className="flex aspect-4/3 items-center justify-center overflow-hidden bg-muted">
              {selected.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- remote Supabase Storage URL
                <img
                  src={selected.image_url}
                  alt=""
                  className="size-full object-cover"
                />
              ) : (
                <PackageIcon
                  className="size-12 text-muted-foreground/50"
                  aria-hidden
                />
              )}
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-semibold leading-snug break-words normal-case tracking-normal">
                {selected.name}
              </h3>
              {selected.description ? (
                <p className="text-sm leading-relaxed text-muted-foreground break-words">
                  {selected.description}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No description for this item.
                </p>
              )}
            </div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-2xl font-semibold tabular-nums">
                {formatMoney(selected.price)}
              </p>
              <StockStatusBadge status={selected.status} />
            </div>
          </div>
        ) : null}
      </ManagementModal>
    </div>
  );
}
