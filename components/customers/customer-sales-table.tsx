import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  customerPaymentStatusVariant,
  formatCustomerDateTime,
  formatCustomerMoney,
} from "@/lib/customers/customer-display";
import type { CustomerSaleSummary } from "@/types/customer";

export function CustomerSalesTable({ sales }: { sales: CustomerSaleSummary[] }) {
  return (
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
          {sales.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={5}
                className="h-24 text-center text-muted-foreground"
              >
                No sales linked to this customer yet.
              </TableCell>
            </TableRow>
          ) : (
            sales.map((sale) => (
              <TableRow key={sale.id}>
                <TableCell className="text-muted-foreground">
                  <span className="block">
                    {formatCustomerDateTime(sale.created_at)}
                  </span>
                  <span className="mt-0.5 block text-xs tabular-nums sm:hidden">
                    Paid {formatCustomerMoney(sale.amount_paid)}
                  </span>
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {formatCustomerMoney(sale.total_amount)}
                </TableCell>
                <TableCell className="hidden text-right tabular-nums text-muted-foreground sm:table-cell">
                  {formatCustomerMoney(sale.amount_paid)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCustomerMoney(sale.remaining)}
                </TableCell>
                <TableCell>
                  <Badge variant={customerPaymentStatusVariant(sale.status)}>
                    {sale.status}
                  </Badge>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
