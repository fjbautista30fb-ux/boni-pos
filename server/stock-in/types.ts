import type { StockInListItem } from "@/types/stock-in";

export type StockInBulkCreateResult =
  | { success: true; data: StockInListItem[] }
  | { success: false; error: string };
