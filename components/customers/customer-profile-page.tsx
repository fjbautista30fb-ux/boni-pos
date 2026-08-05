"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon, PencilIcon } from "lucide-react";
import { toast } from "sonner";

import { CustomerPaymentsTable } from "@/components/customers/customer-payments-table";
import { CustomerSalesTable } from "@/components/customers/customer-sales-table";
import { CustomerUtangCard } from "@/components/customers/customer-utang-card";
import { AddPaymentForm } from "@/components/form/add-payment-form";
import { CustomerForm } from "@/components/form/customer-form";
import { ConfirmDialog } from "@/components/management/confirm-dialog";
import { ManagementModal } from "@/components/management/management-modal";
import { PageHeader } from "@/components/management/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatCustomerMoney } from "@/lib/customers/customer-display";
import { sumCustomerUtang } from "@/lib/customers/utang";
import { cn } from "@/lib/utils";
import { voidPayment } from "@/server/customers/void-payment";
import type {
  Customer,
  CustomerPayment,
  CustomerSaleSummary,
} from "@/types/customer";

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
      description: `Restored ${formatCustomerMoney(result.data.amount)} to utang`,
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

          <CustomerUtangCard totalUtang={totalUtang} />
          <CustomerSalesTable sales={initialSales} />
          <CustomerPaymentsTable
            payments={initialPayments}
            onDeletePayment={setPaymentToDelete}
          />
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
            ? `Delete payment of ${formatCustomerMoney(paymentToDelete.amount)}? Utang will be restored on the sales this payment settled.`
            : null
        }
        confirmLabel="Delete payment"
        destructive
        onConfirm={confirmDeletePayment}
      />
    </div>
  );
}
