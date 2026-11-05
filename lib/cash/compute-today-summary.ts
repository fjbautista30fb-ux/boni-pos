import type {
  CashTransaction,
  CashTransactionType,
} from "@/types/cash-transaction";

export type CashSourceKey =
  | "sales"
  | "credit"
  | "expenses"
  | "stock_in"
  | "deposits"
  | "vault";

export const CASH_SOURCE_LABEL: Record<CashSourceKey, string> = {
  sales: "Sales",
  credit: "Credit payments",
  expenses: "Expenses",
  stock_in: "Stock in",
  deposits: "Deposits / withdrawals",
  vault: "Vault transfers",
};

const SOURCE_BY_TYPE: Partial<Record<CashTransactionType, CashSourceKey>> = {
  sale: "sales",
  sale_void: "sales",
  credit_payment: "credit",
  credit_payment_void: "credit",
  expense: "expenses",
  expense_void: "expenses",
  stock_in: "stock_in",
  opening_cash: "deposits",
  transfer_to_vault: "vault",
  transfer_from_vault: "vault",
};

export type CashDaySummary = {
  cashIn: number;
  cashOut: number;
  net: number;
  /** Net drawer effect per source, only sources that moved today. */
  bySource: { key: CashSourceKey; label: string; net: number }[];
};

/**
 * Drawer cash movement for one date (YYYY-MM-DD). Vault deposits/withdrawals
 * never touch the drawer, so they are left out, matching computeCashBalances.
 */
export function computeDaySummary(
  transactions: CashTransaction[],
  date: string,
): CashDaySummary {
  let cashIn = 0;
  let cashOut = 0;
  const totals = new Map<CashSourceKey, number>();

  for (const row of transactions) {
    if (row.date !== date) continue;
    const source = SOURCE_BY_TYPE[row.type];
    if (!source) continue;

    const amount = Number(row.amount);
    const signed = row.direction === "IN" ? amount : -amount;
    if (row.direction === "IN") cashIn += amount;
    else cashOut += amount;
    totals.set(source, (totals.get(source) ?? 0) + signed);
  }

  const bySource = (Object.keys(CASH_SOURCE_LABEL) as CashSourceKey[])
    .filter((key) => (totals.get(key) ?? 0) !== 0)
    .map((key) => ({
      key,
      label: CASH_SOURCE_LABEL[key],
      net: totals.get(key) ?? 0,
    }));

  return { cashIn, cashOut, net: cashIn - cashOut, bySource };
}

/** Local calendar date as YYYY-MM-DD (same convention as the cash forms). */
export function localDateString(now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}
