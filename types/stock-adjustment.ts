export type StockAdjustment = {
  id: string | number;
  store_id: string | number;
  product_id: string | number;
  previous_qty: number;
  actual_qty: number;
  difference: number;
  reason: string;
  stock_adjustment_date: string;
  created_at: string;
};

export type StockAdjustmentProduct = {
  name: string;
  sku: string | null;
};

export type StockAdjustmentListItem = StockAdjustment & {
  product: StockAdjustmentProduct | StockAdjustmentProduct[] | null;
};

export function stockAdjustmentProductName(
  item: StockAdjustmentListItem,
): string {
  const product = Array.isArray(item.product) ? item.product[0] : item.product;
  return product?.name ?? `Product #${item.product_id}`;
}

export function stockAdjustmentProductSku(
  item: StockAdjustmentListItem,
): string | null {
  const product = Array.isArray(item.product) ? item.product[0] : item.product;
  return product?.sku ?? null;
}
