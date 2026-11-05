import type { CashDaySummary } from "@/lib/cash/compute-today-summary";
import type { ReportSummary } from "@/lib/reports/compute-report";
import type { RestockSummary } from "@/lib/restock";
import type { CashCount } from "@/types/cash-count";
import type { CashShift } from "@/types/cash-shift";

export type DailySummary = {
  date: string;
  storeName: string;
  report: ReportSummary;
  cash: CashDaySummary;
  drawerCash: number;
  vaultCash: number;
  returns: { count: number; value: number; cashRefunded: number };
  counts: CashCount[];
  shifts: CashShift[];
  restock: RestockSummary;
  /** Utang still owed by customers right now (not just for this date). */
  utangOwed: number;
  utangCustomers: number;
};

function money(value: number) {
  return Number(value).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function signed(value: number) {
  return `${value < 0 ? "-" : ""}${money(Math.abs(value))}`;
}

function differenceText(difference: number) {
  if (Math.abs(difference) < 0.005) return "matched";
  return `${difference < 0 ? "short" : "over"} ${money(Math.abs(difference))}`;
}

export function formatSummaryDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-PH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Plain-text version of the summary, for pasting into Messenger, Viber or SMS. */
export function buildSummaryText(summary: DailySummary): string {
  const { report, cash, returns } = summary;
  const lines: string[] = [
    `${summary.storeName} — ${formatSummaryDate(summary.date)}`,
    "",
    `Sales: ${money(report.sales)} (${report.saleCount} ${report.saleCount === 1 ? "sale" : "sales"})`,
    `Gross profit: ${signed(report.grossProfit)}`,
    `Expenses: ${money(report.expenses)}`,
    `Net profit: ${signed(report.netProfit)}`,
  ];

  if (report.unpaid > 0) {
    lines.push(`Utang added: ${money(report.unpaid)}`);
  }
  if (returns.count > 0) {
    lines.push(
      `Returns: ${returns.count} (${money(returns.value)}${returns.cashRefunded > 0 ? `, ${money(returns.cashRefunded)} refunded in cash` : ""})`,
    );
  }

  lines.push(
    "",
    `Drawer cash in: ${money(cash.cashIn)}`,
    `Drawer cash out: ${money(cash.cashOut)}`,
    `Drawer now: ${signed(summary.drawerCash)}`,
    `Vault: ${signed(summary.vaultCash)}`,
  );

  const counted = summary.counts[0];
  if (counted) {
    lines.push(
      `Cash count: counted ${money(counted.counted)} vs expected ${money(counted.expected)} — ${differenceText(counted.difference)}`,
    );
  }
  for (const shift of summary.shifts) {
    if (shift.closed_at && shift.closing_counted != null && shift.closing_expected != null) {
      lines.push(
        `Shift closed${shift.closed_by_name ? ` by ${shift.closed_by_name}` : ""}: counted ${money(shift.closing_counted)} vs expected ${money(shift.closing_expected)} — ${differenceText(shift.closing_counted - shift.closing_expected)}`,
      );
    }
  }

  lines.push("");
  lines.push(
    `Utang owed by customers: ${money(summary.utangOwed)} (${summary.utangCustomers} ${summary.utangCustomers === 1 ? "customer" : "customers"})`,
  );
  const lowCount = summary.restock.outOfStock + summary.restock.lowStock;
  lines.push(
    lowCount === 0
      ? "Stock: all levels fine"
      : `Stock to refill: ${summary.restock.outOfStock} out of stock, ${summary.restock.lowStock} low`,
  );

  return lines.join("\n");
}
