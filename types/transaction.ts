export type PaymentMode = "Cash" | "Online" | "Credit";
export type PaymentStatus = "Paid" | "Unpaid" | "Partial";

export type Transaction = {
  id: string | number;
  store_id: string | number | null;
  customer_id?: string | number | null;
  total_amount: number;
  total_cost: number;
  amount_paid: number;
  payment_mode: PaymentMode | null;
  payment_status: PaymentStatus | null;
  created_at: string;
};

export type TransactionItem = {
  id: string | number;
  transaction_id: string | number | null;
  product_id: string | number | null;
  quantity: number;
  price: number;
};

export type TransactionSaleItem = {
  id: string | number;
  product_id: string | number | null;
  quantity: number;
  price: number;
  product_name: string | null;
};

export type TransactionWithItems = Transaction & {
  items: TransactionSaleItem[];
};
