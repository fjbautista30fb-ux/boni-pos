export type Customer = {
  id: string | number;
  store_id: string | number;
  name: string;
  phone: string | null;
  note: string | null;
  created_at: string;
};

export type CustomerListItem = Customer & {
  total_utang: number;
  open_sale_count: number;
  /** Whole days since the oldest unpaid sale (Philippine calendar days); null if nothing is owed. */
  oldest_open_days: number | null;
};

export type CustomerPayment = {
  id: string | number;
  customer_id: string | number;
  store_id: string | number;
  amount: number;
  created_at: string;
  can_undo: boolean;
};

export type CustomerSaleSummary = {
  id: string | number;
  store_id: string | number | null;
  customer_id: string | number | null;
  total_amount: number;
  amount_paid: number;
  payment_mode: string | null;
  payment_status: "Paid" | "Unpaid" | "Partial" | null;
  created_at: string;
  remaining: number;
  status: "Paid" | "Unpaid" | "Partial";
};
