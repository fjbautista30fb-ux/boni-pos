import { listDateKeys, toDateKey } from "@/lib/app-time";
import type { Expense } from "@/types/expense";
import type { TransactionWithItems } from "@/types/transaction";

export type ReportSummary = {
  sales: number;
  cost: number;
  grossProfit: number;
  /** Gross profit as a % of sales, or null when there were no sales. */
  marginPct: number | null;
  expenses: number;
  netProfit: number;
  saleCount: number;
  averageSale: number;
  /** Cash/online actually received on these sales (not later utang payments). */
  collected: number;
  /** Still unpaid on these sales. */
  unpaid: number;
};

export type ReportDay = {
  dateKey: string;
  saleCount: number;
  sales: number;
  grossProfit: number;
  expenses: number;
  netProfit: number;
};

export type ReportProduct = {
  key: string;
  name: string;
  quantity: number;
  revenue: number;
};

export type SalesReport = {
  summary: ReportSummary;
  days: ReportDay[];
  topProducts: ReportProduct[];
};

const TOP_PRODUCTS = 10;

/**
 * Profit report for a date range. Sales are counted when they are made (so
 * utang sales count as sales; the unpaid part is shown separately), and
 * expenses on their expense date.
 */
export function computeSalesReport(
  sales: TransactionWithItems[],
  expenses: Expense[],
  from: string,
  to: string,
): SalesReport {
  const days = new Map<string, ReportDay>(
    listDateKeys(from, to).map((dateKey) => [
      dateKey,
      {
        dateKey,
        saleCount: 0,
        sales: 0,
        grossProfit: 0,
        expenses: 0,
        netProfit: 0,
      },
    ]),
  );

  let totalSales = 0;
  let totalCost = 0;
  let collected = 0;
  let unpaid = 0;
  let saleCount = 0;
  const products = new Map<string, ReportProduct>();

  for (const sale of sales) {
    const key = toDateKey(sale.created_at);
    const day = key ? days.get(key) : undefined;
    if (!day) continue;

    const amount = Number(sale.total_amount);
    const cost = Number(sale.total_cost ?? 0);
    const paid = Number(sale.amount_paid);

    day.saleCount += 1;
    day.sales += amount;
    day.grossProfit += amount - cost;

    saleCount += 1;
    totalSales += amount;
    totalCost += cost;
    collected += Math.min(paid, amount);
    unpaid += Math.max(0, amount - paid);

    for (const item of sale.items) {
      const name = item.product_name?.trim() || "Unknown product";
      const productKey =
        item.product_id != null
          ? `id:${item.product_id}`
          : `name:${name.toLowerCase()}`;
      const existing = products.get(productKey) ?? {
        key: productKey,
        name,
        quantity: 0,
        revenue: 0,
      };
      existing.quantity += Number(item.quantity);
      existing.revenue += Number(item.price) * Number(item.quantity);
      products.set(productKey, existing);
    }
  }

  let totalExpenses = 0;
  for (const expense of expenses) {
    const day = days.get(expense.expense_date);
    if (!day) continue;
    const amount = Number(expense.amount);
    day.expenses += amount;
    totalExpenses += amount;
  }

  const dayRows = Array.from(days.values()).map((day) => ({
    ...day,
    netProfit: day.grossProfit - day.expenses,
  }));

  const grossProfit = totalSales - totalCost;

  return {
    summary: {
      sales: totalSales,
      cost: totalCost,
      grossProfit,
      marginPct: totalSales > 0 ? (grossProfit / totalSales) * 100 : null,
      expenses: totalExpenses,
      netProfit: grossProfit - totalExpenses,
      saleCount,
      averageSale: saleCount > 0 ? totalSales / saleCount : 0,
      collected,
      unpaid,
    },
    days: dayRows,
    topProducts: Array.from(products.values())
      .sort(
        (a, b) =>
          b.revenue - a.revenue ||
          b.quantity - a.quantity ||
          a.name.localeCompare(b.name),
      )
      .slice(0, TOP_PRODUCTS),
  };
}
