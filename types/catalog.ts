import type { StockStatus } from "@/lib/stock-status";

export type PublicCatalogProduct = {
  id: string | number;
  name: string;
  description: string | null;
  price: number;
  status: StockStatus;
  image_url: string | null;
};

export type PublicCatalog = {
  storeId: string | number;
  storeName: string;
  products: PublicCatalogProduct[];
};
