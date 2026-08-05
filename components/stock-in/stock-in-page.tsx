"use client";

import { useMemo, useState } from "react";

import { StockInForm } from "@/components/form/stock-in-form";
import { ManagementModal } from "@/components/management/management-modal";
import { PageHeader } from "@/components/management/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Product } from "@/types/product";
import {
  stockInProductName,
  stockInProductSku,
  type StockInListItem,
} from "@/types/stock-in";

function formatMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatStockInDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function StockInPage({
  initialStockIns,
  products,
}: {
  initialStockIns: StockInListItem[];
  products: Product[];
}) {
  const [stockIns, setStockIns] = useState(initialStockIns);
  const [addOpen, setAddOpen] = useState(false);

  const totalAmount = useMemo(
    () => stockIns.reduce((sum, row) => sum + Number(row.total), 0),
    [stockIns],
  );

  function handleStockInCreated(rows: StockInListItem[]) {
    setStockIns((current) =>
      [...rows, ...current].sort((a, b) => {
        const dateCompare = b.stock_in_date.localeCompare(a.stock_in_date);
        if (dateCompare !== 0) return dateCompare;
        return b.created_at.localeCompare(a.created_at);
      }),
    );
    setAddOpen(false);
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <PageHeader
            title="Stock In"
            description="Record incoming stock and monitor restock cost"
            buttonText="Add Stock"
            onAction={() => setAddOpen(true)}
          />

          <div className="px-4 lg:px-6">
            <p className="text-sm text-muted-foreground">
              {stockIns.length === 0
                ? "No stock in records yet."
                : `${stockIns.length} ${stockIns.length === 1 ? "record" : "records"} · Total ${formatMoney(totalAmount)}`}
            </p>
          </div>

          <div className="px-4 lg:px-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Unit cost</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stockIns.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="py-8 text-center text-muted-foreground"
                    >
                      Add stock when inventory arrives.
                    </TableCell>
                  </TableRow>
                ) : (
                  stockIns.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="whitespace-nowrap">
                        {formatStockInDate(row.stock_in_date)}
                      </TableCell>
                      <TableCell>
                        <div className="min-w-0">
                          <p className="truncate font-medium">
                            {stockInProductName(row)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {stockInProductSku(row)?.trim() || "No SKU"}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {row.qty}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(row.unit_cost)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(row.total)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      <ManagementModal
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Add Stock"
        description="Select products, set quantity and unit cost, then save."
        contentClassName="sm:max-w-5xl"
      >
        <StockInForm
          key={addOpen ? "open" : "closed"}
          products={products}
          onSuccess={handleStockInCreated}
          onCancel={() => setAddOpen(false)}
        />
      </ManagementModal>
    </div>
  );
}
