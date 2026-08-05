import type { PaymentStatus } from "@/types/transaction";

export function formatCustomerMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatCustomerDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString();
}

export function customerPaymentStatusVariant(
  status: PaymentStatus,
): "default" | "secondary" | "destructive" {
  if (status === "Paid") return "default";
  if (status === "Partial") return "secondary";
  return "destructive";
}
