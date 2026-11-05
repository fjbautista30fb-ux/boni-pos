import Link from "next/link";

import { PageHeader } from "@/components/management/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import type { SalesReport } from "@/lib/reports/compute-report";
import {
  REPORT_PRESETS,
  type ReportRange,
} from "@/lib/reports/date-range";
import { cn } from "@/lib/utils";

function formatMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDay(dateKey: string) {
  return new Date(`${dateKey}T00:00:00Z`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function describeRange(range: ReportRange) {
  return range.from === range.to
    ? formatDay(range.from)
    : `${formatDay(range.from)} – ${formatDay(range.to)}`;
}

export function SalesReportView({
  storeName,
  range,
  report,
}: {
  storeName: string;
  range: ReportRange;
  report: SalesReport;
}) {
  const { summary, days, topProducts } = report;

  const kpis: { label: string; value: string; negative?: boolean; hint?: string }[] = [
    { label: "Sales", value: formatMoney(summary.sales), hint: `${summary.saleCount} ${summary.saleCount === 1 ? "sale" : "sales"}` },
    { label: "Cost of goods", value: formatMoney(summary.cost) },
    {
      label: "Gross profit",
      value: formatMoney(summary.grossProfit),
      negative: summary.grossProfit < 0,
      hint:
        summary.marginPct === null
          ? undefined
          : `${summary.marginPct.toFixed(1)}% margin`,
    },
    { label: "Expenses", value: formatMoney(summary.expenses) },
    {
      label: "Net profit",
      value: formatMoney(summary.netProfit),
      negative: summary.netProfit < 0,
      hint: "Gross profit − expenses",
    },
  ];

  const activeDays = days.filter(
    (day) => day.saleCount > 0 || day.expenses > 0,
  );

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <PageHeader
            title="Reports"
            description={`${storeName} · ${describeRange(range)}`}
          />

          <div className="flex flex-col gap-3 px-4 lg:px-6">
            <div className="flex flex-wrap gap-2">
              {REPORT_PRESETS.map((preset) => (
                <Link
                  key={preset.key}
                  href={`/seller/reports?range=${preset.key}`}
                  aria-current={range.preset === preset.key ? "page" : undefined}
                  className={cn(
                    buttonVariants({
                      variant: range.preset === preset.key ? "default" : "outline",
                      size: "sm",
                    }),
                  )}
                >
                  {preset.label}
                </Link>
              ))}
            </div>

            <form
              method="get"
              action="/seller/reports"
              className="flex flex-wrap items-end gap-3"
            >
              <div className="grid gap-1.5">
                <Label htmlFor="report_from">From</Label>
                <Input
                  id="report_from"
                  name="from"
                  type="date"
                  defaultValue={range.from}
                  required
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="report_to">To</Label>
                <Input
                  id="report_to"
                  name="to"
                  type="date"
                  defaultValue={range.to}
                  required
                />
              </div>
              <Button type="submit" size="sm" variant="outline">
                Apply range
              </Button>
            </form>
          </div>

          <div className="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-5 dark:*:data-[slot=card]:bg-card">
            {kpis.map((kpi) => (
              <Card key={kpi.label} className="@container/card">
                <CardHeader>
                  <CardDescription>{kpi.label}</CardDescription>
                  <CardTitle
                    className={cn(
                      "text-2xl font-semibold tabular-nums",
                      kpi.negative && "text-destructive",
                    )}
                  >
                    {kpi.value}
                  </CardTitle>
                  {kpi.hint ? (
                    <p className="text-xs text-muted-foreground">{kpi.hint}</p>
                  ) : null}
                </CardHeader>
              </Card>
            ))}
          </div>

          <div className="px-4 text-sm text-muted-foreground lg:px-6">
            Average sale {formatMoney(summary.averageSale)} · Received at sale{" "}
            {formatMoney(summary.collected)} · Still unpaid (utang){" "}
            {formatMoney(summary.unpaid)}. Sales count when they are made, so
            utang sales are included in profit; later utang payments are not
            counted again.
          </div>

          <div className="px-4 lg:px-6">
            <h2 className="mb-2 text-base font-semibold">By day</h2>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Sales</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">
                    Gross profit
                  </TableHead>
                  <TableHead className="hidden text-right sm:table-cell">
                    Expenses
                  </TableHead>
                  <TableHead className="text-right">Net profit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeDays.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No sales or expenses in this range.
                    </TableCell>
                  </TableRow>
                ) : (
                  activeDays
                    .slice()
                    .reverse()
                    .map((day) => (
                      <TableRow key={day.dateKey}>
                        <TableCell>
                          {formatDay(day.dateKey)}
                          <span className="ml-2 text-xs text-muted-foreground">
                            {day.saleCount} {day.saleCount === 1 ? "sale" : "sales"}
                          </span>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoney(day.sales)}
                        </TableCell>
                        <TableCell className="hidden text-right tabular-nums sm:table-cell">
                          {formatMoney(day.grossProfit)}
                        </TableCell>
                        <TableCell className="hidden text-right tabular-nums sm:table-cell">
                          {formatMoney(day.expenses)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right font-medium tabular-nums",
                            day.netProfit < 0 && "text-destructive",
                          )}
                        >
                          {formatMoney(day.netProfit)}
                        </TableCell>
                      </TableRow>
                    ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="px-4 lg:px-6">
            <h2 className="mb-2 text-base font-semibold">Top products</h2>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Qty sold</TableHead>
                  <TableHead className="text-right">Sales</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topProducts.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No products sold in this range.
                    </TableCell>
                  </TableRow>
                ) : (
                  topProducts.map((product) => (
                    <TableRow key={product.key}>
                      <TableCell className="font-medium">{product.name}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {product.quantity}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(product.revenue)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </div>
  );
}
