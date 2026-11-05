import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { formatCashMoney } from "@/lib/cash/cash-transaction-display";
import type { CashDaySummary } from "@/lib/cash/compute-today-summary";
import type { CashShift } from "@/types/cash-shift";

function formatWhen(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  });
}

function describeDifference(difference: number) {
  if (Math.abs(difference) < 0.005) return "Matched";
  return `${difference < 0 ? "Short" : "Over"} ${formatCashMoney(Math.abs(difference))}`;
}

export function CashShiftCard({
  shifts,
  openSummary,
  onOpen,
  onClose,
}: {
  shifts: CashShift[];
  /** Drawer activity since the open shift started (null when no shift is open). */
  openSummary: CashDaySummary | null;
  onOpen: () => void;
  onClose: () => void;
}) {
  const openShift = shifts.find((shift) => shift.closed_at === null) ?? null;
  const closed = shifts.filter((shift) => shift.closed_at !== null).slice(0, 4);

  return (
    <div className="px-4 lg:px-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardDescription>
              {openShift ? "Shift open" : "Shift"}
            </CardDescription>
            {openShift ? (
              <Button type="button" size="sm" onClick={onClose}>
                Close Shift
              </Button>
            ) : (
              <Button type="button" size="sm" variant="outline" onClick={onOpen}>
                Open Shift
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm">
          {openShift ? (
            <div className="grid gap-1">
              <p>
                Started {formatWhen(openShift.opened_at)}
                {openShift.opened_by_name ? ` by ${openShift.opened_by_name}` : ""}
              </p>
              <p className="text-muted-foreground tabular-nums">
                Opening count {formatCashMoney(openShift.opening_counted)} ·{" "}
                {describeDifference(
                  openShift.opening_counted - openShift.opening_expected,
                )}
              </p>
              {openSummary ? (
                <p className="tabular-nums">
                  So far this shift: in {formatCashMoney(openSummary.cashIn)} ·
                  out {formatCashMoney(openSummary.cashOut)} · net{" "}
                  {formatCashMoney(openSummary.net)}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-muted-foreground">
              No shift open. Open a shift with the drawer count at the start of
              the day, and close it with the final count.
            </p>
          )}

          {closed.length > 0 ? (
            <ul className="grid gap-2 border-t pt-3">
              {closed.map((shift) => {
                const diff =
                  (shift.closing_counted ?? 0) - (shift.closing_expected ?? 0);
                const off = Math.abs(diff) >= 0.005;
                return (
                  <li
                    key={shift.id}
                    className="flex flex-wrap items-baseline justify-between gap-2 tabular-nums"
                  >
                    <span className="text-muted-foreground">
                      {formatWhen(shift.opened_at)} →{" "}
                      {shift.closed_at ? formatWhen(shift.closed_at) : ""}
                      {shift.closed_by_name ? ` · ${shift.closed_by_name}` : ""}
                    </span>
                    <span className="text-muted-foreground">
                      Expected {formatCashMoney(shift.closing_expected ?? 0)} ·
                      Counted {formatCashMoney(shift.closing_counted ?? 0)}
                    </span>
                    <span className={off ? "text-destructive" : undefined}>
                      {describeDifference(diff)}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
