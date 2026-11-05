import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import {
  formatCashDate,
  formatCashMoney,
} from "@/lib/cash/cash-transaction-display";
import type { CashCount } from "@/types/cash-count";

function describeDifference(difference: number) {
  if (Math.abs(difference) < 0.005) return "Matched";
  return `${difference < 0 ? "Short" : "Over"} ${formatCashMoney(Math.abs(difference))}`;
}

export function CashLastCountCard({ counts }: { counts: CashCount[] }) {
  const last = counts[0];

  return (
    <div className="px-4 lg:px-6">
      <Card>
        <CardHeader>
          <CardDescription>Cash count</CardDescription>
        </CardHeader>
        <CardContent>
          {!last ? (
            <p className="text-sm text-muted-foreground">
              No cash count yet. Count the drawer at the end of the day to
              check it against the ledger.
            </p>
          ) : (
            <ul className="grid gap-2 text-sm">
              {counts.map((count, index) => {
                const off = Math.abs(count.difference) >= 0.005;
                return (
                  <li
                    key={count.id}
                    className="flex flex-wrap items-baseline justify-between gap-2 tabular-nums"
                  >
                    <span
                      className={index === 0 ? "font-medium" : "text-muted-foreground"}
                    >
                      {formatCashDate(count.date)}
                      {index === 0 ? " · latest" : ""}
                    </span>
                    <span className="text-muted-foreground">
                      Expected {formatCashMoney(count.expected)} · Counted{" "}
                      {formatCashMoney(count.counted)}
                    </span>
                    <span className={off ? "text-destructive" : undefined}>
                      {describeDifference(count.difference)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
