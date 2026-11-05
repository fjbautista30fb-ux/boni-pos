import { getStockStatus, type StockStatus } from "@/lib/stock-status";
import type { Product } from "@/types/product";

export type RestockItem = {
  id: string | number;
  name: string;
  sku: string | null;
  stock_qty: number;
  threshold: number | null;
  status: Exclude<StockStatus, "available">;
  /** Units needed to get back up to the threshold (0 if no threshold set). */
  shortBy: number;
  /** Last known unit cost. */
  cost: number;
  /** shortBy × cost: a rough cost to refill up to the threshold. */
  estimatedCost: number;
};

export type RestockSummary = {
  outOfStock: number;
  lowStock: number;
  estimatedCost: number;
};

export function buildRestockList(products: Product[]): RestockItem[] {
  const items: RestockItem[] = [];

  for (const product of products) {
    const status = getStockStatus(product.stock_qty, product.threshold);
    if (status === "available") continue;

    const stock = Number(product.stock_qty);
    const threshold = product.threshold ?? 0;
    const shortBy = Math.max(0, threshold - stock);
    const cost = Number(product.cost ?? 0);

    items.push({
      id: product.id,
      name: product.name,
      sku: product.sku,
      stock_qty: stock,
      threshold: product.threshold,
      status,
      shortBy,
      cost,
      estimatedCost: shortBy * cost,
    });
  }

  // Out of stock first, then the biggest gap, then by name.
  return items.sort((a, b) => {
    if (a.status !== b.status) return a.status === "out_of_stock" ? -1 : 1;
    if (a.shortBy !== b.shortBy) return b.shortBy - a.shortBy;
    return a.name.localeCompare(b.name);
  });
}

export function summarizeRestock(items: RestockItem[]): RestockSummary {
  return {
    outOfStock: items.filter((item) => item.status === "out_of_stock").length,
    lowStock: items.filter((item) => item.status === "low_stock").length,
    estimatedCost: items.reduce((sum, item) => sum + item.estimatedCost, 0),
  };
}
