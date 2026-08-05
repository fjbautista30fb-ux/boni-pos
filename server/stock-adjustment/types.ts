import type { StockAdjustmentListItem } from "@/types/stock-adjustment";

export type StockAdjustmentBulkCreateResult =
  | { success: true; data: StockAdjustmentListItem[] }
  | { success: false; error: string };
