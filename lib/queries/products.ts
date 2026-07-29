import { createClient } from "@/utils/supabase/client";
import type { Product } from "@/types/product";

export function productsQueryKey(storeId: string | number) {
  return ["products", storeId] as const;
}

export async function fetchStoreProducts(
  storeId: string | number,
): Promise<Product[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("product")
    .select()
    .eq("store_id", storeId)
    .eq("is_active", true);

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as Product[];
}
