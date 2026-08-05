"use client";

import { useState } from "react";

import { StockAdjustmentForm } from "@/components/form/stock-adjustment-form";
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
import { cn } from "@/lib/utils";
import type { Product } from "@/types/product";
import {
  stockAdjustmentProductName,
  stockAdjustmentProductSku,
  type StockAdjustmentListItem,
} from "@/types/stock-adjustment";

function formatAdjustmentDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDiff(value: number) {
  if (value > 0) return `+${value}`;
  return String(value);
}

export function StockAdjustmentPage({
  initialAdjustments,
  products,
}: {
  initialAdjustments: StockAdjustmentListItem[];
  products: Product[];
}) {
  const [adjustments, setAdjustments] = useState(initialAdjustments);
  const [addOpen, setAddOpen] = useState(false);

  function handleAdjustmentCreated(rows: StockAdjustmentListItem[]) {
    setAdjustments((current) =>
      [...rows, ...current].sort((a, b) => {
        const dateCompare = b.stock_adjustment_date.localeCompare(
          a.stock_adjustment_date,
        );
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
            title="Stock Adjustment"
            description="Correct on-hand stock after counts or discrepancies"
            buttonText="Adjust Stock"
            onAction={() => setAddOpen(true)}
          />

          <div className="px-4 lg:px-6">
            <p className="text-sm text-muted-foreground">
              {adjustments.length === 0
                ? "No stock adjustments yet."
                : `${adjustments.length} ${adjustments.length === 1 ? "record" : "records"}`}
            </p>
          </div>

          <div className="px-4 lg:px-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Previous</TableHead>
                  <TableHead className="text-right">Actual</TableHead>
                  <TableHead className="text-right">Difference</TableHead>
                  <TableHead>Reason</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {adjustments.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-8 text-center text-muted-foreground"
                    >
                      Adjust stock when a count differs from the system.
                    </TableCell>
                  </TableRow>
                ) : (
                  adjustments.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="whitespace-nowrap">
                        {formatAdjustmentDate(row.stock_adjustment_date)}
                      </TableCell>
                      <TableCell>
                        <div className="min-w-0">
                          <p className="truncate font-medium">
                            {stockAdjustmentProductName(row)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {stockAdjustmentProductSku(row)?.trim() ||
                              "No SKU"}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {row.previous_qty}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {row.actual_qty}
                      </TableCell>
                      <TableCell
                        className={cn(
                          "text-right tabular-nums",
                          row.difference > 0 && "text-emerald-600",
                          row.difference < 0 && "text-destructive",
                        )}
                      >
                        {formatDiff(row.difference)}
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-muted-foreground">
                        {row.reason}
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
        title="Adjust Stock"
        description="Select products, enter actual stock, and save the difference."
        contentClassName="sm:max-w-5xl"
      >
        <StockAdjustmentForm
          key={addOpen ? "open" : "closed"}
          products={products}
          onSuccess={handleAdjustmentCreated}
          onCancel={() => setAddOpen(false)}
        />
      </ManagementModal>
    </div>
  );
}
