"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { SearchIcon } from "lucide-react";

import {
  DataListTable,
  type DataListColumn,
} from "@/components/data-list-table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatStockMovementType,
  stockMovementProductName,
  stockMovementProductSku,
  type StockMovementListItem,
} from "@/types/stock-movement";
import type { Store } from "@/types/store";

function toLocalDateKey(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString();
}

function formatSignedQty(value: number) {
  const qty = Number(value);
  if (qty > 0) return `+${qty}`;
  return String(qty);
}

function matchesQuery(
  movement: StockMovementListItem,
  query: string,
  storeName: string,
): boolean {
  if (!query) return true;

  const haystack = [
    stockMovementProductName(movement),
    stockMovementProductSku(movement) ?? "",
    formatStockMovementType(movement.type),
    movement.type,
    movement.note ?? "",
    storeName,
  ]
    .join(" ")
    .toLowerCase();

  return haystack.includes(query);
}

function inDateRange(
  movement: StockMovementListItem,
  dateFrom: string,
  dateTo: string,
): boolean {
  if (!dateFrom && !dateTo) return true;
  const key = toLocalDateKey(movement.created_at);
  if (!key) return false;
  if (dateFrom && key < dateFrom) return false;
  if (dateTo && key > dateTo) return false;
  return true;
}

export function StockHistoryTable({
  movements,
  stores,
  showStore = false,
}: {
  movements: StockMovementListItem[];
  stores: Store[];
  showStore?: boolean;
}) {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const storeNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const store of stores) {
      map.set(String(store.id), store.store_name);
    }
    return map;
  }, [stores]);

  const query = deferredSearch.trim().toLowerCase();

  const filteredMovements = useMemo(() => {
    return movements.filter((movement) => {
      if (!inDateRange(movement, dateFrom, dateTo)) return false;
      const storeName =
        storeNameById.get(String(movement.store_id)) ??
        String(movement.store_id);
      return matchesQuery(movement, query, storeName);
    });
  }, [movements, query, storeNameById, dateFrom, dateTo]);

  const columns = useMemo((): DataListColumn<StockMovementListItem>[] => {
    const cols: DataListColumn<StockMovementListItem>[] = [
      {
        id: "created_at",
        header: "Date",
        cell: (row) => (
          <span className="tabular-nums text-muted-foreground whitespace-nowrap">
            {formatDate(row.created_at)}
          </span>
        ),
      },
      {
        id: "product",
        header: "Product",
        cell: (row) => {
          const name = stockMovementProductName(row);
          const sku = stockMovementProductSku(row);
          return (
            <div className="min-w-0">
              <p className="truncate font-medium">{name}</p>
              {sku ? (
                <p className="truncate text-xs text-muted-foreground">{sku}</p>
              ) : null}
            </div>
          );
        },
      },
    ];

    if (showStore) {
      cols.push({
        id: "store",
        header: "Store",
        className: "hidden md:table-cell",
        cell: (row) =>
          storeNameById.get(String(row.store_id)) ?? String(row.store_id),
      });
    }

    cols.push(
      {
        id: "type",
        header: "Type",
        cell: (row) => formatStockMovementType(row.type),
      },
      {
        id: "quantity",
        header: "Qty",
        className: "text-right",
        cell: (row) => (
          <span className="font-medium tabular-nums">
            {formatSignedQty(row.quantity)}
          </span>
        ),
      },
      {
        id: "balance_after",
        header: "Balance",
        className: "hidden text-right sm:table-cell",
        cell: (row) => (
          <span className="tabular-nums text-muted-foreground">
            {row.balance_after}
          </span>
        ),
      },
      {
        id: "note",
        header: "Note",
        className: "hidden max-w-56 lg:table-cell",
        cell: (row) => (
          <span className="truncate text-muted-foreground">
            {row.note ?? "—"}
          </span>
        ),
      },
    );

    return cols;
  }, [showStore, storeNameById]);

  const emptyMessage =
    movements.length === 0
      ? "No stock movements yet."
      : "No movements match your filters.";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 px-4 lg:px-6">
        <div className="relative min-w-0 max-w-md flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by product, type, or note..."
            aria-label="Search stock history"
            className="pl-6"
          />
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="grid min-w-40 flex-1 gap-1.5 sm:max-w-48">
            <Label htmlFor="stock-history-from" className="text-xs">
              Date from
            </Label>
            <Input
              id="stock-history-from"
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) => setDateFrom(event.target.value)}
            />
          </div>
          <div className="grid min-w-40 flex-1 gap-1.5 sm:max-w-48">
            <Label htmlFor="stock-history-to" className="text-xs">
              Date to
            </Label>
            <Input
              id="stock-history-to"
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => setDateTo(event.target.value)}
            />
          </div>
        </div>
      </div>

      <DataListTable
        data={filteredMovements}
        columns={columns}
        emptyMessage={emptyMessage}
      />
    </div>
  );
}
