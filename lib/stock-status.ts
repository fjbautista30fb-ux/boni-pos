export type StockStatus = "out_of_stock" | "low_stock" | "available";

export function getStockStatus(
  stockQty: number,
  threshold: number | null | undefined,
): StockStatus {
  if (stockQty <= 0) return "out_of_stock";
  if (threshold != null && stockQty <= threshold) return "low_stock";
  return "available";
}

export const STOCK_STATUS_LABEL: Record<StockStatus, string> = {
  out_of_stock: "Out of stock",
  low_stock: "Low stock",
  available: "Available",
};
