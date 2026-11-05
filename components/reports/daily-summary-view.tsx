import Link from "next/link";

import { PageHeader } from "@/components/management/page-header";
import { SummaryActions } from "@/components/reports/summary-actions";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addDays, todayKey } from "@/lib/app-time";
import {
  buildSummaryText,
  formatSummaryDate,
  type DailySummary,
} from "@/lib/reports/daily-summary";
import { cn } from "@/lib/utils";

function money(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function differenceLabel(difference: number) {
  if (Math.abs(difference) < 0.005) return "Matched";
  return `${difference < 0 ? "Short" : "Over"} ${money(Math.abs(difference))}`;
}

export function DailySummaryView({ summary }: { summary: DailySummary }) {
  const { report, cash, returns } = summary;
  const isToday = summary.date === todayKey();
  const text = buildSummaryText(summary);

  const kpis = [
    { label: "Sales", value: money(report.sales), hint: `${report.saleCount} ${report.saleCount === 1 ? "sale" : "sales"}` },
    { label: "Gross profit", value: money(report.grossProfit), negative: report.grossProfit < 0 },
    { label: "Expenses", value: money(report.expenses) },
    { label: "Net profit", value: money(report.netProfit), negative: report.netProfit < 0 },
  ];

  const lowCount = summary.restock.outOfStock + summary.restock.lowStock;

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <PageHeader
            title="Daily Summary"
            description={`${summary.storeName} · ${formatSummaryDate(summary.date)}`}
            action={<SummaryActions text={text} />}
          />

          <div className="flex flex-wrap items-end gap-2 px-4 lg:px-6 print:hidden">
            <Link
              href={`/seller/summary?date=${addDays(summary.date, -1)}`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              ← Previous day
            </Link>
            {isToday ? null : (
              <Link
                href="/seller/summary"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Today
              </Link>
            )}
            {isToday ? null : (
              <Link
                href={`/seller/summary?date=${addDays(summary.date, 1)}`}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Next day →
              </Link>
            )}
            <form method="get" action="/seller/summary" className="flex items-end gap-2">
              <div className="grid gap-1.5">
                <Label htmlFor="summary_date">Date</Label>
                <Input
                  id="summary_date"
                  name="date"
                  type="date"
                  max={todayKey()}
                  defaultValue={summary.date}
                  required
                />
              </div>
              <Button type="submit" size="sm" variant="outline">
                Go
              </Button>
            </form>
          </div>

          <div className="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4 dark:*:data-[slot=card]:bg-card">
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

          <div className="grid gap-4 px-4 lg:grid-cols-2 lg:px-6">
            <Card>
              <CardHeader>
                <CardDescription>Cash drawer</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm tabular-nums">
                <Row label="Cash in" value={money(cash.cashIn)} />
                <Row label="Cash out" value={money(cash.cashOut)} />
                <Row label="Net for the day" value={money(cash.net)} />
                <Row
                  label="Drawer now"
                  value={money(summary.drawerCash)}
                  bold
                  negative={summary.drawerCash < 0}
                />
                <Row label="Vault now" value={money(summary.vaultCash)} />
                {cash.bySource.length > 0 ? (
                  <ul className="mt-1 flex flex-wrap gap-2 border-t pt-3">
                    {cash.bySource.map((source) => (
                      <li
                        key={source.key}
                        className="rounded-md border px-2.5 py-1"
                      >
                        <span className="text-muted-foreground">{source.label} </span>
                        <span className={source.net < 0 ? "text-destructive" : undefined}>
                          {source.net < 0 ? "-" : "+"}
                          {money(Math.abs(source.net))}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription>Counts and shifts</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm tabular-nums">
                {summary.counts.length === 0 && summary.shifts.length === 0 ? (
                  <p className="text-muted-foreground">
                    No cash count or shift recorded for this day.
                  </p>
                ) : null}
                {summary.counts.map((count) => (
                  <Row
                    key={`count-${count.id}`}
                    label={`Count · counted ${money(count.counted)} / expected ${money(count.expected)}`}
                    value={differenceLabel(count.difference)}
                    negative={Math.abs(count.difference) >= 0.005}
                  />
                ))}
                {summary.shifts.map((shift) => {
                  const closed =
                    shift.closed_at !== null &&
                    shift.closing_counted != null &&
                    shift.closing_expected != null;
                  return (
                    <Row
                      key={`shift-${shift.id}`}
                      label={`Shift${shift.opened_by_name ? ` · ${shift.opened_by_name}` : ""}${closed ? ` · counted ${money(shift.closing_counted ?? 0)} / expected ${money(shift.closing_expected ?? 0)}` : " · still open"}`}
                      value={
                        closed
                          ? differenceLabel(
                              (shift.closing_counted ?? 0) - (shift.closing_expected ?? 0),
                            )
                          : "Open"
                      }
                      negative={
                        closed &&
                        Math.abs(
                          (shift.closing_counted ?? 0) - (shift.closing_expected ?? 0),
                        ) >= 0.005
                      }
                    />
                  );
                })}
                {returns.count > 0 ? (
                  <Row
                    label={`Returns (${returns.count})`}
                    value={`${money(returns.value)}${returns.cashRefunded > 0 ? ` · ${money(returns.cashRefunded)} cash` : ""}`}
                  />
                ) : null}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 px-4 lg:grid-cols-2 lg:px-6">
            <Card>
              <CardHeader>
                <CardDescription>Utang</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm tabular-nums">
                <Row label="Added today" value={money(report.unpaid)} />
                <Row
                  label={`Owed by ${summary.utangCustomers} ${summary.utangCustomers === 1 ? "customer" : "customers"} now`}
                  value={money(summary.utangOwed)}
                  bold
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardDescription>Stock</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm tabular-nums">
                {lowCount === 0 ? (
                  <p className="text-muted-foreground">All stock levels look fine.</p>
                ) : (
                  <>
                    <Row label="Out of stock" value={String(summary.restock.outOfStock)} />
                    <Row label="Low stock" value={String(summary.restock.lowStock)} />
                    <Link
                      href="/seller/restock"
                      className="text-sm underline print:hidden"
                    >
                      Open the restock list
                    </Link>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="px-4 lg:px-6">
            <h2 className="mb-2 text-base font-semibold">Message to share</h2>
            <pre className="overflow-x-auto whitespace-pre-wrap border bg-muted/40 p-3 text-sm">
              {text}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  bold,
  negative,
}: {
  label: string;
  value: string;
  bold?: boolean;
  negative?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={cn(bold && "font-semibold", negative && "text-destructive")}
      >
        {value}
      </span>
    </div>
  );
}
