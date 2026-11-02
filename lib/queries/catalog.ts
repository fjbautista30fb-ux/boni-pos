import { cookies } from "next/headers";

import { selectAll } from "@/lib/queries/paginate";
import { getStockStatus } from "@/lib/stock-status";
import type { PublicCatalog, PublicCatalogProduct } from "@/types/catalog";
import { createClient } from "@/utils/supabase/server";

type StoreRow = {
  id: string | number;
  store_name: string;
  is_active: boolean;
};

type ProductRow = {
  id: string | number;
  name: string;
  description: string | null;
  price: number;
  stock_qty: number;
  threshold: number | null;
  image_url: string | null;
};

export async function fetchPublicCatalog(
  storeId: string,
): Promise<PublicCatalog | null> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: store, error: storeError } = await supabase
    .from("store")
    .select("id, store_name, is_active")
    .eq("id", storeId)
    .eq("is_active", true)
    .maybeSingle();

  if (storeError || !store) {
    return null;
  }

  const storeRow = store as StoreRow;

  const products = await selectAll<ProductRow>(() =>
    supabase
      .from("product")
      .select("id, name, description, price, stock_qty, threshold, image_url")
      .eq("store_id", storeRow.id)
      .eq("is_active", true)
      .order("name", { ascending: true }),
  );

  const catalogProducts: PublicCatalogProduct[] = products.map((product) => ({
    id: product.id,
    name: product.name,
    description: product.description,
    price: Number(product.price),
    status: getStockStatus(product.stock_qty, product.threshold),
    image_url: product.image_url ?? null,
  }));

  return {
    storeId: storeRow.id,
    storeName: storeRow.store_name,
    products: catalogProducts,
  };
}
