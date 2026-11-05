import type { PaymentMode } from "@/types/transaction";

export type ReturnPreview = {
  /** Value of the items being returned (at the price they were sold for). */
  value: number;
  /** Cash handed back from the drawer (cash sales only). */
  cashRefund: number;
  /** Reduction of what the customer still owes. */
  utangReduced: number;
  /** Money returned outside the app (online-paid sales). */
  refundedElsewhere: number;
  newTotal: number;
};

/**
 * Mirrors the money rules of create_sale_return so the seller sees what will
 * happen before confirming. The database does the real work.
 */
export function previewReturn(sale: {
  totalAmount: number;
  amountPaid: number;
  paymentMode: PaymentMode | null;
  value: number;
}): ReturnPreview {
  const value = Math.min(Math.max(0, sale.value), sale.totalAmount);
  const newTotal = Math.max(0, sale.totalAmount - value);
  const oldOwed = Math.max(0, sale.totalAmount - sale.amountPaid);

  let newPaid = sale.amountPaid;
  let cashRefund = 0;
  let refundedElsewhere = 0;

  if (sale.amountPaid > newTotal) {
    const excess = sale.amountPaid - newTotal;
    newPaid = newTotal;
    if (sale.paymentMode === "Cash") cashRefund = excess;
    else refundedElsewhere = excess;
  }

  const newOwed = Math.max(0, newTotal - newPaid);

  return {
    value,
    cashRefund,
    utangReduced: Math.max(0, oldOwed - newOwed),
    refundedElsewhere,
    newTotal,
  };
}
