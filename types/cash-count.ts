export type CashCount = {
  id: string | number;
  store_id: string | number;
  date: string;
  expected: number;
  counted: number;
  /** counted - expected: negative = short, positive = over. */
  difference: number;
  note: string | null;
  created_at: string;
};
