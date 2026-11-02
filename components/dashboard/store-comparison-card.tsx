import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { SellerDashboardMetrics } from "@/lib/dashboard/seller-metrics";

export type StoreBreakdownRow = {
  storeId: string | number;
  storeName: string;
  metrics: SellerDashboardMetrics;
};

function formatMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function StoreComparisonCard({ rows }: { rows: StoreBreakdownRow[] }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>By store</CardDescription>
        <CardTitle className="text-lg font-semibold">Today per store</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Store</TableHead>
              <TableHead className="text-right">Sales</TableHead>
              <TableHead className="text-right">Profit</TableHead>
              <TableHead className="text-right">Receivables</TableHead>
              <TableHead className="text-right">Expenses</TableHead>
              <TableHead className="text-right">Low stock</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.storeId}>
                <TableCell className="font-medium">{row.storeName}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMoney(row.metrics.todaySales)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMoney(row.metrics.todayProfit)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMoney(row.metrics.receivables)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMoney(row.metrics.todayExpenses)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {row.metrics.stockAlerts.length}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
