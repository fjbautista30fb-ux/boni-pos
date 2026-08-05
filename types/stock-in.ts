export type StockIn = {
  id: string | number;
  store_id: string | number;
  product_id: string | number;
  qty: number;
  unit_cost: number;
  total: number;
  stock_in_date: string;
  created_at: string;
};

export type StockInProduct = {
  name: string;
  sku: string | null;
};

export type StockInListItem = StockIn & {
  product: StockInProduct | StockInProduct[] | null;
};

export function stockInProductName(item: StockInListItem): string {
  const product = Array.isArray(item.product) ? item.product[0] : item.product;
  return product?.name ?? `Product #${item.product_id}`;
}

export function stockInProductSku(item: StockInListItem): string | null {
  const product = Array.isArray(item.product) ? item.product[0] : item.product;
  return product?.sku ?? null;
}
