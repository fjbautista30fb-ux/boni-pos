import {
  addDays,
  listDateKeys,
  toDateKey,
  todayKey,
} from "@/lib/app-time";
import { getStockStatus, type StockStatus } from "@/lib/stock-status";
import type { Expense } from "@/types/expense";
import type { Product } from "@/types/product";
import type { TransactionWithItems } from "@/types/transaction";

export type StockAlertItem = {
  id: string | number;
  name: string;
  stock_qty: number;
  threshold: number | null;
  status: Exclude<StockStatus, "available">;
};

export type TopProductItem = {
  key: string;
  name: string;
  quantity: number;
};

export type DailySalesPoint = {
  dateKey: string;
  label: string;
  sales: number;
  kita: number;
};

export type SellerDashboardMetrics = {
  todaySales: number;
  todayProfit: number;
  todayCount: number;
  todayCashCollected: number;
  receivables: number;
  receivablesCount: number;
  todayExpenses: number;
  todayExpensesCount: number;
  stockAlerts: StockAlertItem[];
  topProducts: TopProductItem[];
  dailySales: DailySalesPoint[];
};

const DAILY_SALES_DAYS = 7;

// "Today" and day buckets use app time (Philippine time), not the server's
// timezone, so they match the admin pages and don't roll over at 8am.
function todayInputValue() {
  return todayKey();
}

function toLocalDateKey(value: string) {
  return toDateKey(value);
}

function buildDailySales(
  sales: TransactionWithItems[],
  days = DAILY_SALES_DAYS,
): DailySalesPoint[] {
  const totals = new Map<string, { sales: number; kita: number }>();

  for (const sale of sales) {
    const key = toLocalDateKey(sale.created_at);
    if (!key) continue;
    const amount = Number(sale.total_amount);
    const cost = Number(sale.total_cost ?? 0);
    const existing = totals.get(key) ?? { sales: 0, kita: 0 };
    existing.sales += amount;
    existing.kita += amount - cost;
    totals.set(key, existing);
  }

  const end = todayKey();

  return listDateKeys(addDays(end, -(days - 1)), end).map((dateKey) => ({
    dateKey,
    label: new Date(`${dateKey}T00:00:00Z`).toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }),
    sales: totals.get(dateKey)?.sales ?? 0,
    kita: totals.get(dateKey)?.kita ?? 0,
  }));
}

/** First day (app time) the dashboard needs sales for: today plus the chart window. */
export function dashboardSalesWindowStart(): string {
  return addDays(todayKey(), -(DAILY_SALES_DAYS - 1));
}

function filterSalesByToday(sales: TransactionWithItems[]) {
  const today = todayInputValue();
  return sales.filter((sale) => toLocalDateKey(sale.created_at) === today);
}

function summarizeTopProducts(
  sales: TransactionWithItems[],
  limit = 5,
): TopProductItem[] {
  const byKey = new Map<string, TopProductItem>();

  for (const sale of sales) {
    for (const item of sale.items) {
      const name = item.product_name?.trim() || "Unknown product";
      const key =
        item.product_id != null
          ? `id:${item.product_id}`
          : `name:${name.toLowerCase()}`;
      const existing = byKey.get(key);
      if (existing) {
        existing.quantity += item.quantity;
      } else {
        byKey.set(key, { key, name, quantity: item.quantity });
      }
    }
  }

  return Array.from(byKey.values())
    .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name))
    .slice(0, limit);
}

function collectStockAlerts(products: Product[]): StockAlertItem[] {
  const alerts: StockAlertItem[] = [];

  for (const product of products) {
    const status = getStockStatus(product.stock_qty, product.threshold);
    if (status === "available") continue;
    alerts.push({
      id: product.id,
      name: product.name,
      stock_qty: product.stock_qty,
      threshold: product.threshold,
      status,
    });
  }

  return alerts.sort((a, b) => {
    if (a.status !== b.status) {
      return a.status === "out_of_stock" ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });
}

export function computeSellerDashboardMetrics(
  products: Product[],
  sales: TransactionWithItems[],
  expenses: Expense[] = [],
): SellerDashboardMetrics {
  const todaySalesList = filterSalesByToday(sales);

  let todaySales = 0;
  let todayProfit = 0;
  let todayCashCollected = 0;

  for (const sale of todaySalesList) {
    const amount = Number(sale.total_amount);
    const cost = Number(sale.total_cost ?? 0);
    todaySales += amount;
    todayProfit += amount - cost;
    todayCashCollected += Number(sale.amount_paid);
  }

  let receivables = 0;
  let receivablesCount = 0;

  for (const sale of sales) {
    const status = sale.payment_status;
    if (status !== "Unpaid" && status !== "Partial") continue;
    const owed = Math.max(
      0,
      Number(sale.total_amount) - Number(sale.amount_paid),
    );
    if (owed <= 0) continue;
    receivables += owed;
    receivablesCount += 1;
  }

  const today = todayInputValue();
  let todayExpenses = 0;
  let todayExpensesCount = 0;

  for (const expense of expenses) {
    if (expense.expense_date !== today) continue;
    todayExpenses += Number(expense.amount);
    todayExpensesCount += 1;
  }

  return {
    todaySales,
    todayProfit,
    todayCount: todaySalesList.length,
    todayCashCollected,
    receivables,
    receivablesCount,
    todayExpenses,
    todayExpensesCount,
    stockAlerts: collectStockAlerts(products),
    topProducts: summarizeTopProducts(todaySalesList),
    dailySales: buildDailySales(sales),
  };
}
