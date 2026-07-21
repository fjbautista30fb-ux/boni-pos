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

export function countOpenSales(
  sales: { total_amount: number; amount_paid: number }[],
): number {
  return sales.filter((sale) =>
    isOpenSale(sale.total_amount, sale.amount_paid),
  ).length;
}
