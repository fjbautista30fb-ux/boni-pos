"use client";

import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type {
  PaymentStatus,
  TransactionWithItems,
} from "@/types/transaction";

type ReportView = "sales" | "items";

type SoldItemSummary = {
  key: string;
  name: string;
  quantity: number;
};

function todayInputValue() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toLocalDateKey(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString();
}

function formatRangeLabel(from: string, to: string) {
  const fromDate = new Date(`${from}T00:00:00`);
  const toDate = new Date(`${to}T00:00:00`);
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
    return `${from} – ${to}`;
  }
  if (from === to) return fromDate.toLocaleDateString();
  return `${fromDate.toLocaleDateString()} – ${toDate.toLocaleDateString()}`;
}

function statusVariant(
  status: PaymentStatus | null,
): "default" | "secondary" | "destructive" {
  if (status === "Paid") return "default";
  if (status === "Partial") return "secondary";
  return "destructive";
}

function filterSalesByRange(
  sales: TransactionWithItems[],
  dateFrom: string,
  dateTo: string,
) {
  return sales.filter((sale) => {
    const key = toLocalDateKey(sale.created_at);
    if (!key) return false;
    return key >= dateFrom && key <= dateTo;
  });
}

function summarizeItemsSold(sales: TransactionWithItems[]): SoldItemSummary[] {
  const byKey = new Map<string, SoldItemSummary>();

  for (const sale of sales) {
    for (const item of sale.items) {
      const name = item.product_name?.trim() || "Unknown product";
      const key =
        item.product_id != null
          ? `id:${item.product_id}`
          : `name:${name.toLowerCase()}`;
      const existing = byKey.get(key);
      if (existing) {
        existing.quantity += item.quantity;
      } else {
        byKey.set(key, { key, name, quantity: item.quantity });
      }
    }
  }

  return Array.from(byKey.values()).sort(
    (a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name),
  );
}

export function PosReportModal({
  open,
  onOpenChange,
  sales,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sales: TransactionWithItems[];
}) {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [reportSales, setReportSales] = useState<TransactionWithItems[] | null>(
    null,
  );
  const [reportView, setReportView] = useState<ReportView>("sales");

  const [wasOpen, setWasOpen] = useState(open);

  // Reset to today's report each time the modal opens.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      const today = todayInputValue();
      setDateFrom(today);
      setDateTo(today);
      setReportSales(null);
      setReportView("sales");
    }
  }

  const canCreate =
    Boolean(dateFrom) && Boolean(dateTo) && dateFrom <= dateTo;

  const showingReport = reportSales !== null;
  const totalSale = (reportSales ?? []).reduce(
    (sum, sale) => sum + Number(sale.total_amount),
    0,
  );
  const totalCost = (reportSales ?? []).reduce(
    (sum, sale) => sum + Number(sale.total_cost ?? 0),
    0,
  );
  const totalTubo = totalSale - totalCost;
  const itemsSold = summarizeItemsSold(reportSales ?? []);
  const totalItemsSold = itemsSold.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );

  function handleCreate() {
    if (!canCreate) return;
    setReportView("sales");
    setReportSales(filterSalesByRange(sales, dateFrom, dateTo));
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setReportSales(null);
      setReportView("sales");
    }
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {open ? (
        <DialogContent
          className={showingReport ? "sm:max-w-3xl" : "sm:max-w-md"}
        >
          {showingReport ? (
            <>
              <DialogHeader>
                <DialogTitle>Sales Report</DialogTitle>
                <DialogDescription>
                  {formatRangeLabel(dateFrom, dateTo)} · {reportSales.length}{" "}
                  {reportSales.length === 1 ? "sale" : "sales"}
                </DialogDescription>
              </DialogHeader>

              <ToggleGroup
                variant="outline"
                size="sm"
                spacing={0}
                value={[reportView]}
                onValueChange={(values) => {
                  const next = values[0];
                  if (next === "sales" || next === "items") {
                    setReportView(next);
                  }
                }}
              >
                <ToggleGroupItem value="sales">Sales</ToggleGroupItem>
                <ToggleGroupItem value="items">Items sold</ToggleGroupItem>
              </ToggleGroup>

              <div className="max-h-[50vh] overflow-auto border">
                {reportView === "sales" ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="h-12 px-3">Sale #</TableHead>
                        <TableHead className="h-12 px-3">Date</TableHead>
                        <TableHead className="hidden h-12 px-3 sm:table-cell">
                          Mode
                        </TableHead>
                        <TableHead className="h-12 px-3">Status</TableHead>
                        <TableHead className="h-12 px-3 text-right">
                          Total
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reportSales.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={5}
                            className="h-24 text-center text-muted-foreground"
                          >
                            No sales in this date range.
                          </TableCell>
                        </TableRow>
                      ) : (
                        reportSales.map((sale) => (
                          <TableRow key={sale.id}>
                            <TableCell className="px-3 py-3 font-medium tabular-nums">
                              #{sale.id}
                            </TableCell>
                            <TableCell className="px-3 py-3 text-muted-foreground">
                              {formatDate(sale.created_at)}
                            </TableCell>
                            <TableCell className="hidden px-3 py-3 text-muted-foreground sm:table-cell">
                              {sale.payment_mode ?? "—"}
                            </TableCell>
                            <TableCell className="px-3 py-3">
                              {sale.payment_status ? (
                                <Badge
                                  variant={statusVariant(sale.payment_status)}
                                >
                                  {sale.payment_status}
                                </Badge>
                              ) : (
                                <span className="text-xs text-muted-foreground">
                                  —
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="px-3 py-3 text-right font-medium tabular-nums">
                              {formatMoney(sale.total_amount)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                ) : (
                  <ul className="divide-y">
                    {itemsSold.length === 0 ? (
                      <li className="px-3 py-8 text-center text-sm text-muted-foreground">
                        No items sold in this date range.
                      </li>
                    ) : (
                      itemsSold.map((item) => (
                        <li
                          key={item.key}
                          className="flex items-center justify-between gap-3 px-3 py-2.5"
                        >
                          <p className="min-w-0 truncate text-sm font-medium">
                            {item.name}
                          </p>
                          <p className="shrink-0 text-sm tabular-nums text-muted-foreground">
                            {item.quantity} sold
                          </p>
                        </li>
                      ))
                    )}
                  </ul>
                )}
              </div>

              <div className="space-y-2 border-t pt-3 text-sm">
                {reportView === "sales" ? (
                  <>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-muted-foreground">Total cost</span>
                      <span className="tabular-nums">
                        {formatMoney(totalCost)}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-muted-foreground">Total gain</span>
                      <span className="tabular-nums">
                        {formatMoney(totalTubo)}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold tracking-wider uppercase text-muted-foreground">
                        Total
                      </span>
                      <span className="text-lg font-bold tabular-nums">
                        {formatMoney(totalSale)}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-semibold tracking-wider uppercase text-muted-foreground">
                      Total items
                    </span>
                    <span className="text-lg font-bold tabular-nums">
                      {totalItemsSold}
                    </span>
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setReportSales(null);
                    setReportView("sales");
                  }}
                >
                  Back
                </Button>
                <Button
                  type="button"
                  className="w-full sm:w-auto"
                  onClick={() => handleOpenChange(false)}
                >
                  Done
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Generate Report</DialogTitle>
                <DialogDescription>
                  Choose a date range for the sales report.
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="report-date-from">Date from</Label>
                  <Input
                    id="report-date-from"
                    type="date"
                    value={dateFrom}
                    max={dateTo || undefined}
                    onChange={(event) => setDateFrom(event.target.value)}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="report-date-to">Date to</Label>
                  <Input
                    id="report-date-to"
                    type="date"
                    value={dateTo}
                    min={dateFrom || undefined}
                    onChange={(event) => setDateTo(event.target.value)}
                  />
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  className="w-full sm:w-auto"
                  disabled={!canCreate}
                  onClick={handleCreate}
                >
                  Create
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
