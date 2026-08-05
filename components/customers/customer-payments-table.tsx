"use client";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatCustomerDateTime,
  formatCustomerMoney,
} from "@/lib/customers/customer-display";
import type { CustomerPayment } from "@/types/customer";

export function CustomerPaymentsTable({
  payments,
  onDeletePayment,
}: {
  payments: CustomerPayment[];
  onDeletePayment: (payment: CustomerPayment) => void;
}) {
  return (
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
          {payments.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={3}
                className="h-24 text-center text-muted-foreground"
              >
                No repayments recorded yet.
              </TableCell>
            </TableRow>
          ) : (
            payments.map((payment) => (
              <TableRow key={payment.id}>
                <TableCell className="text-muted-foreground">
                  {formatCustomerDateTime(payment.created_at)}
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {formatCustomerMoney(payment.amount)}
                </TableCell>
                <TableCell className="text-right">
                  {payment.can_undo ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => onDeletePayment(payment)}
                    >
                      Delete
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
