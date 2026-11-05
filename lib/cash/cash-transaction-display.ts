import type {
  CashTransaction,
  CashTransactionDirection,
  CashTransactionType,
} from "@/types/cash-transaction";

export const CASH_TRANSACTION_TYPE_LABEL: Record<CashTransactionType, string> =
  {
    opening_cash: "Deposit",
    sale: "Sale",
    credit_payment: "Credit Payment",
    expense: "Expense",
    stock_in: "Stock In",
    transfer_to_vault: "Transfer to Vault",
    transfer_from_vault: "Transfer from Vault",
    vault_deposit: "Deposit",
    vault_withdrawal: "Withdrawal",
    sale_void: "Sale Voided",
    sale_return: "Sale Return",
    expense_void: "Expense Voided",
    credit_payment_void: "Payment Voided",
  };

export function getCashTransactionTypeLabel(
  type: CashTransactionType,
  direction: CashTransactionDirection,
) {
  if (type === "opening_cash") {
    return direction === "IN" ? "Deposit" : "Withdrawal";
  }
  return CASH_TRANSACTION_TYPE_LABEL[type];
}

/** Vault-page amount sign: + when vault gains, - when vault loses. */
export function getVaultCashSign(row: CashTransaction): "IN" | "OUT" {
  if (
    row.type === "transfer_to_vault" ||
    row.type === "vault_deposit"
  ) {
    return "IN";
  }
  if (
    row.type === "transfer_from_vault" ||
    row.type === "vault_withdrawal"
  ) {
    return "OUT";
  }
  return row.direction;
}

export function formatCashMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatCashDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function sortCashTransactions(rows: CashTransaction[]) {
  return [...rows].sort((a, b) => {
    const dateCompare = b.date.localeCompare(a.date);
    if (dateCompare !== 0) return dateCompare;
    return b.created_at.localeCompare(a.created_at);
  });
}

export function filterCashTransactionsByDate(
  rows: CashTransaction[],
  dateFrom: string,
  dateTo: string,
) {
  return rows.filter((row) => {
    if (dateFrom && row.date < dateFrom) return false;
    if (dateTo && row.date > dateTo) return false;
    return true;
  });
}
