"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { EyeIcon, Trash2Icon, Undo2Icon } from "lucide-react";
import { toast } from "sonner";

import { formatCartMoney } from "@/components/pos/cart-panel";
import {
  type ReceiptData,
  PosReceiptModal,
} from "@/components/pos/receipt-modal";
import { PosReportModal } from "@/components/pos/report-modal";
import { ReturnSaleDialog } from "@/components/pos/return-sale-dialog";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { productsQueryKey } from "@/lib/queries/products";
import { transactionsQueryKey } from "@/lib/queries/transactions";
import { deleteSale } from "@/server/transactions/delete-sale";
import type { PaymentStatus, TransactionWithItems } from "@/types/transaction";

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

function statusVariant(
  status: PaymentStatus | null,
): "default" | "secondary" | "destructive" {
  if (status === "Paid") return "default";
  if (status === "Partial") return "secondary";
  return "destructive";
}

function toReceiptData(sale: TransactionWithItems): ReceiptData {
  const createdAt = new Date(sale.created_at);
  return {
    transactionId: sale.id,
    lines: sale.items.map((item) => ({
      name: item.product_name ?? "Unknown product",
      qty: item.quantity,
      price: item.price,
    })),
    note: "",
    total: sale.total_amount,
    amountPaid: sale.amount_paid,
    paymentMode: sale.payment_mode ?? "Cash",
    paymentStatus: sale.payment_status ?? "Unpaid",
    createdAt: Number.isNaN(createdAt.getTime()) ? new Date() : createdAt,
  };
}

const COLUMN_COUNT = 7;

export function PosSalesList({
  sales,
  storeId,
  isLoading = false,
}: {
  sales: TransactionWithItems[];
  storeId: string | number;
  isLoading?: boolean;
}) {
  const queryClient = useQueryClient();
  const [selectedSale, setSelectedSale] = useState<TransactionWithItems | null>(
    null,
  );
  const [saleToDelete, setSaleToDelete] = useState<TransactionWithItems | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [saleToReturn, setSaleToReturn] = useState<TransactionWithItems | null>(
    null,
  );

  async function refreshAfterChange() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: productsQueryKey(storeId),
      }),
      queryClient.invalidateQueries({
        queryKey: transactionsQueryKey(storeId),
      }),
    ]);
  }

  const deleteReceipt = saleToDelete ? toReceiptData(saleToDelete) : null;
  const deleteItemCount = deleteReceipt
    ? deleteReceipt.lines.reduce((sum, line) => sum + line.qty, 0)
    : 0;

  async function confirmDelete() {
    if (!saleToDelete || deleting) return;

    const sale = saleToDelete;
    setDeleting(true);

    const result = await deleteSale({
      storeId,
      transactionId: sale.id,
    });

    setDeleting(false);

    if (!result.success) {
      toast.error("Could not delete sale", {
        description: result.error,
      });
      return;
    }

    setSaleToDelete(null);
    toast.success("Sale deleted", {
      description: `#${sale.id} · inventory restored`,
    });

    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: productsQueryKey(storeId),
      }),
      queryClient.invalidateQueries({
        queryKey: transactionsQueryKey(storeId),
      }),
    ]);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setReportOpen(true)}
        >
          Generate Report
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="h-14 px-4 lg:h-12 lg:px-3">Sale #</TableHead>
            <TableHead className="h-14 px-4 lg:h-12 lg:px-3">Date</TableHead>
            <TableHead className="h-14 px-4 text-right lg:h-12 lg:px-3">
              Total
            </TableHead>
            <TableHead className="hidden h-14 px-4 text-right sm:table-cell lg:h-12 lg:px-3">
              Paid
            </TableHead>
            <TableHead className="hidden h-14 px-4 md:table-cell lg:h-12 lg:px-3">
              Mode
            </TableHead>
            <TableHead className="h-14 px-4 lg:h-12 lg:px-3">Status</TableHead>
            <TableHead className="h-14 w-40 px-4 text-right lg:h-12 lg:px-3">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            Array.from({ length: 5 }).map((_, index) => (
              <TableRow key={`sales-skeleton-${index}`}>
                <TableCell className="h-16 px-4 py-4 lg:h-auto lg:px-3 lg:py-3">
                  <Skeleton className="h-4 w-12" />
                </TableCell>
                <TableCell className="h-16 px-4 py-4 lg:h-auto lg:px-3 lg:py-3">
                  <Skeleton className="h-4 w-36" />
                </TableCell>
                <TableCell className="h-16 px-4 py-4 lg:h-auto lg:px-3 lg:py-3">
                  <Skeleton className="ml-auto h-4 w-16" />
                </TableCell>
                <TableCell className="hidden h-16 px-4 py-4 sm:table-cell lg:h-auto lg:px-3 lg:py-3">
                  <Skeleton className="ml-auto h-4 w-16" />
                </TableCell>
                <TableCell className="hidden h-16 px-4 py-4 md:table-cell lg:h-auto lg:px-3 lg:py-3">
                  <Skeleton className="h-4 w-14" />
                </TableCell>
                <TableCell className="h-16 px-4 py-4 lg:h-auto lg:px-3 lg:py-3">
                  <Skeleton className="h-4 w-14" />
                </TableCell>
                <TableCell className="h-16 px-4 py-4 lg:h-auto lg:px-3 lg:py-3">
                  <Skeleton className="ml-auto h-8 w-28" />
                </TableCell>
              </TableRow>
            ))
          ) : sales.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={COLUMN_COUNT}
                className="h-24 text-center text-muted-foreground"
              >
                No sales yet.
              </TableCell>
            </TableRow>
          ) : (
            sales.map((sale) => {
              const itemCount = sale.items.reduce(
                (sum, item) => sum + item.quantity,
                0,
              );

              return (
                <TableRow key={sale.id}>
                  <TableCell className="h-16 px-4 py-4 font-medium tabular-nums lg:h-auto lg:px-3 lg:py-3">
                    #{sale.id}
                    <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                      {itemCount} {itemCount === 1 ? "item" : "items"}
                    </span>
                  </TableCell>
                  <TableCell className="h-16 px-4 py-4 text-muted-foreground lg:h-auto lg:px-3 lg:py-3">
                    <span className="block">{formatDate(sale.created_at)}</span>
                    <span className="mt-1 block text-xs sm:hidden">
                      Paid {formatMoney(sale.amount_paid)}
                      {sale.payment_mode ? ` · ${sale.payment_mode}` : ""}
                    </span>
                  </TableCell>
                  <TableCell className="h-16 px-4 py-4 text-right font-medium tabular-nums lg:h-auto lg:px-3 lg:py-3">
                    {formatMoney(sale.total_amount)}
                  </TableCell>
                  <TableCell className="hidden h-16 px-4 py-4 text-right tabular-nums text-muted-foreground sm:table-cell lg:h-auto lg:px-3 lg:py-3">
                    {formatMoney(sale.amount_paid)}
                  </TableCell>
                  <TableCell className="hidden h-16 px-4 py-4 text-muted-foreground md:table-cell lg:h-auto lg:px-3 lg:py-3">
                    {sale.payment_mode ?? "—"}
                  </TableCell>
                  <TableCell className="h-16 px-4 py-4 lg:h-auto lg:px-3 lg:py-3">
                    {sale.payment_status ? (
                      <Badge variant={statusVariant(sale.payment_status)}>
                        {sale.payment_status}
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="h-16 px-4 py-4 text-right lg:h-auto lg:px-3 lg:py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setSelectedSale(sale)}
                      >
                        <EyeIcon data-icon="inline-start" />
                        View
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        disabled={itemCount === 0}
                        onClick={() => setSaleToReturn(sale)}
                      >
                        <Undo2Icon data-icon="inline-start" />
                        Return
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setSaleToDelete(sale)}
                      >
                        <Trash2Icon data-icon="inline-start" />
                        Delete
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>

      <PosReceiptModal
        open={selectedSale !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedSale(null);
        }}
        receipt={selectedSale ? toReceiptData(selectedSale) : null}
      />

      <ReturnSaleDialog
        sale={saleToReturn}
        storeId={storeId}
        onOpenChange={(open) => {
          if (!open) setSaleToReturn(null);
        }}
        onReturned={refreshAfterChange}
      />

      <PosReportModal
        open={reportOpen}
        onOpenChange={setReportOpen}
        sales={sales}
      />

      <Dialog
        open={saleToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setSaleToDelete(null);
        }}
      >
        {deleteReceipt ? (
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Delete sale?</DialogTitle>
              <DialogDescription>
                Sale #{deleteReceipt.transactionId} ·{" "}
                {deleteReceipt.createdAt.toLocaleString()}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="border">
                <ul className="divide-y">
                  {deleteReceipt.lines.map((line, index) => (
                    <li
                      key={`${line.name}-${index}`}
                      className="flex items-start justify-between gap-3 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {line.name}
                        </p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {line.qty} × {formatCartMoney(line.price)}
                        </p>
                      </div>
                      <p className="shrink-0 text-sm font-medium tabular-nums">
                        {formatCartMoney(line.price * line.qty)}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2 border-t pt-3 text-sm">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-muted-foreground">
                    Total ({deleteItemCount}{" "}
                    {deleteItemCount === 1 ? "item" : "items"})
                  </span>
                  <span className="font-bold tabular-nums">
                    {formatCartMoney(deleteReceipt.total)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-muted-foreground">Amount paid</span>
                  <span className="tabular-nums">
                    {formatCartMoney(deleteReceipt.amountPaid)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-muted-foreground">Payment</span>
                  <span className="font-medium">
                    {deleteReceipt.paymentMode} · {deleteReceipt.paymentStatus}
                  </span>
                </div>
              </div>

              <p className="text-sm text-muted-foreground">
                Inventory will be restored. This cannot be undone.
              </p>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={deleting}
                onClick={() => setSaleToDelete(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={deleting}
                onClick={confirmDelete}
              >
                {deleting ? "Deleting..." : "Delete sale"}
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}
