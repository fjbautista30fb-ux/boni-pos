export type CashShift = {
  id: string | number;
  store_id: string | number;
  opened_at: string;
  opened_by_name: string | null;
  opening_counted: number;
  opening_expected: number;
  opening_note: string | null;
  closed_at: string | null;
  closed_by_name: string | null;
  closing_counted: number | null;
  closing_expected: number | null;
  closing_note: string | null;
};
