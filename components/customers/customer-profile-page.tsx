"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon, PencilIcon } from "lucide-react";
import { toast } from "sonner";

import { AddPaymentForm } from "@/components/form/add-payment-form";
import { CustomerForm } from "@/components/form/customer-form";
import { ConfirmDialog } from "@/components/management/confirm-dialog";
import { ManagementModal } from "@/components/management/management-modal";
import { PageHeader } from "@/components/management/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { sumCustomerUtang } from "@/lib/customers/utang";
import { cn } from "@/lib/utils";
import { voidPayment } from "@/server/customers/void-payment";
import type {
  Customer,
  CustomerPayment,
  CustomerSaleSummary,
} from "@/types/customer";
import type { PaymentStatus } from "@/types/transaction";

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
  status: PaymentStatus,
): "default" | "secondary" | "destructive" {
  if (status === "Paid") return "default";
  if (status === "Partial") return "secondary";
  return "destructive";
}

export function CustomerProfilePage({
  customer: initialCustomer,
  sales: initialSales,
  payments: initialPayments,
}: {
  customer: Customer;
  sales: CustomerSaleSummary[];
  payments: CustomerPayment[];
}) {
  const router = useRouter();
  const [customer, setCustomer] = useState(initialCustomer);
  const [editOpen, setEditOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentToDelete, setPaymentToDelete] =
    useState<CustomerPayment | null>(null);

  const totalUtang = useMemo(
    () => sumCustomerUtang(initialSales),
    [initialSales],
  );

  function handleCustomerUpdated(next: Customer) {
    setCustomer(next);
    setEditOpen(false);
  }

  function handlePaymentSuccess() {
    setPaymentOpen(false);
    router.refresh();
  }

  async function confirmDeletePayment() {
    if (!paymentToDelete) return;

    const result = await voidPayment({ payment_id: paymentToDelete.id });

    if (!result.success) {
      toast.error("Could not delete payment", {
        description: result.error,
      });
      return;
    }

    toast.success("Payment deleted", {
      description: `Restored ${formatMoney(result.data.amount)} to utang`,
    });
    setPaymentToDelete(null);
    router.refresh();
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <div className="flex flex-col gap-3 px-4 lg:px-6">
            <Link
              href="/seller/customers"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "-ml-2 w-fit px-2",
              )}
            >
              <ArrowLeftIcon data-icon="inline-start" />
              Customers
            </Link>

            <PageHeader
              title={customer.name}
              description={
                [customer.phone, customer.note].filter(Boolean).join(" · ") ||
                "Customer profile"
              }
              className="px-0 lg:px-0"
              action={
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full sm:w-auto"
                    onClick={() => setEditOpen(true)}
                  >
                    <PencilIcon data-icon="inline-start" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="w-full sm:w-auto"
                    disabled={totalUtang <= 0}
                    onClick={() => setPaymentOpen(true)}
                  >
                    Add Payment
                  </Button>
                </div>
              }
            />
          </div>

          <div className="px-4 lg:px-6">
            <div className="rounded-md border bg-muted/40 px-4 py-3">
              <p className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
                Total utang
              </p>
              <p className="mt-1 text-3xl font-semibold tabular-nums">
                {formatMoney(totalUtang)}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {totalUtang <= 0
                  ? "No outstanding balance."
                  : "Payments apply to the oldest unpaid sales first."}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 px-4 lg:px-6">
            <h2 className="text-sm font-semibold tracking-wider uppercase text-muted-foreground">
              Transactions
            </h2>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">
                    Paid
                  </TableHead>
                  <TableHead className="text-right">Remaining</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {initialSales.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No sales linked to this customer yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  initialSales.map((sale) => (
                    <TableRow key={sale.id}>
                      <TableCell className="text-muted-foreground">
                        <span className="block">
                          {formatDate(sale.created_at)}
                        </span>
                        <span className="mt-0.5 block text-xs tabular-nums sm:hidden">
                          Paid {formatMoney(sale.amount_paid)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatMoney(sale.total_amount)}
                      </TableCell>
                      <TableCell className="hidden text-right tabular-nums text-muted-foreground sm:table-cell">
                        {formatMoney(sale.amount_paid)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(sale.remaining)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(sale.status)}>
                          {sale.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-col gap-2 px-4 lg:px-6">
            <h2 className="text-sm font-semibold tracking-wider uppercase text-muted-foreground">
              Payment history
            </h2>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="w-28 text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {initialPayments.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No repayments recorded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  initialPayments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell className="text-muted-foreground">
                        {formatDate(payment.created_at)}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatMoney(payment.amount)}
                      </TableCell>
                      <TableCell className="text-right">
                        {payment.can_undo ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => setPaymentToDelete(payment)}
                          >
                            Delete
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            —
                          </span>
                        )}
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
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Edit Customer"
        description="Update customer details."
      >
        <CustomerForm customer={customer} onSuccess={handleCustomerUpdated} />
      </ManagementModal>

      <ManagementModal
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        title="Add Payment"
        description="Payment will be applied to the oldest unpaid sales first."
      >
        <AddPaymentForm
          customerId={customer.id}
          maxAmount={totalUtang}
          onSuccess={handlePaymentSuccess}
        />
      </ManagementModal>

      <ConfirmDialog
        open={paymentToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPaymentToDelete(null);
        }}
        title="Delete payment?"
        description={
          paymentToDelete
            ? `Delete payment of ${formatMoney(paymentToDelete.amount)}? Utang will be restored on the sales this payment settled.`
            : null
        }
        confirmLabel="Delete payment"
        destructive
        onConfirm={confirmDeletePayment}
      />
    </div>
  );
}
