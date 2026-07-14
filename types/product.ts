export type Product = {
  id: string | number;
  sku: string | null;
  name: string;
  description: string | null;
  cost: number;
  price: number;
  stock_qty: number;
  threshold: number | null;
  store_id: string | number;
};
