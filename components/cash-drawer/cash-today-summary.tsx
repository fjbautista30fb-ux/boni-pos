import { formatCashMoney } from "@/lib/cash/cash-transaction-display";
import type { CashDaySummary } from "@/lib/cash/compute-today-summary";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function CashTodaySummary({ summary }: { summary: CashDaySummary }) {
  const stats = [
    { label: "Cash in", value: summary.cashIn, tone: "" },
    { label: "Cash out", value: summary.cashOut, tone: "" },
    {
      label: "Net",
      value: summary.net,
      tone: summary.net < 0 ? "text-destructive" : "",
    },
  ];

  return (
    <div className="px-4 lg:px-6">
      <Card>
        <CardHeader>
          <CardDescription>Today&apos;s drawer activity</CardDescription>
          <CardTitle className="sr-only">Today</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid grid-cols-3 gap-4">
            {stats.map((stat) => (
              <div key={stat.label}>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
                <p
                  className={`text-lg font-semibold tabular-nums ${stat.tone}`}
                >
                  {formatCashMoney(stat.value)}
                </p>
              </div>
            ))}
          </div>

          {summary.bySource.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No drawer activity today yet.
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {summary.bySource.map((source) => (
                <li
                  key={source.key}
                  className="rounded-md border px-2.5 py-1 text-sm tabular-nums"
                >
                  <span className="text-muted-foreground">{source.label} </span>
                  <span
                    className={source.net < 0 ? "text-destructive" : undefined}
                  >
                    {source.net < 0 ? "-" : "+"}
                    {formatCashMoney(Math.abs(source.net))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
