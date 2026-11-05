import { toDateKey, todayKey } from "@/lib/app-time";
import type { PaymentStatus } from "@/types/transaction";

export function saleRemaining(
  totalAmount: number,
  amountPaid: number,
): number {
  return Math.max(0, Number(totalAmount) - Number(amountPaid));
}

export function deriveSaleStatus(
  totalAmount: number,
  amountPaid: number,
): PaymentStatus {
  const remaining = saleRemaining(totalAmount, amountPaid);
  if (remaining <= 0) return "Paid";
  if (Number(amountPaid) <= 0) return "Unpaid";
  return "Partial";
}

export function isOpenSale(totalAmount: number, amountPaid: number): boolean {
  return saleRemaining(totalAmount, amountPaid) > 0;
}

export function sumCustomerUtang(
  sales: { total_amount: number; amount_paid: number }[],
): number {
  return sales.reduce(
    (sum, sale) => sum + saleRemaining(sale.total_amount, sale.amount_paid),
    0,
  );
}

/**
 * Whole days (Philippine calendar days) since the oldest sale that still has a
 * balance, or null if the customer owes nothing.
 */
export function oldestOpenSaleDays(
  sales: { total_amount: number; amount_paid: number; created_at: string }[],
): number | null {
  const today = todayKey();
  let oldest: number | null = null;

  for (const sale of sales) {
    if (!isOpenSale(sale.total_amount, sale.amount_paid)) continue;
    const key = toDateKey(sale.created_at);
    if (!key) continue;
    const days = Math.max(
      0,
      Math.round(
        (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${key}T00:00:00Z`)) /
          86_400_000,
      ),
    );
    if (oldest === null || days > oldest) oldest = days;
  }

  return oldest;
}

export function countOpenSales(
  sales: { total_amount: number; amount_paid: number }[],
): number {
  return sales.filter((sale) =>
    isOpenSale(sale.total_amount, sale.amount_paid),
  ).length;
}
