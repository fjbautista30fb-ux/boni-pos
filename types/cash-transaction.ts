export type CashTransactionType =
  | "opening_cash"
  | "sale"
  | "credit_payment"
  | "expense"
  | "stock_in"
  | "transfer_to_vault"
  | "transfer_from_vault"
  | "vault_deposit"
  | "vault_withdrawal"
  | "sale_void"
  | "sale_return"
  | "expense_void"
  | "credit_payment_void";

export type CashTransactionDirection = "IN" | "OUT";

export type CashTransaction = {
  ct_id: string | number;
  date: string;
  type: CashTransactionType;
  direction: CashTransactionDirection;
  amount: number;
  store_id: string | number;
  note: string | null;
  created_at: string;
};
