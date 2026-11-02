import { selectAll } from "@/lib/queries/paginate";
import { createClient } from "@/utils/supabase/client";
import type { Category } from "@/types/category";
import type { Product } from "@/types/product";

export function productsQueryKey(storeId: string | number) {
  return ["products", storeId] as const;
}

/** Client-side (react-query) fetch of every active product of a store. */
export async function fetchStoreProducts(
  storeId: string | number,
): Promise<Product[]> {
  const supabase = createClient();

  return selectAll<Product>(() =>
    supabase
      .from("product")
      .select()
      .eq("store_id", storeId)
      .eq("is_active", true),
  );
}

/** Server-side: every active product of a store, past the 1000-row API cap. */
export async function queryActiveProducts(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  storeId: string | number,
  orderByName = false,
): Promise<Product[]> {
  return selectAll<Product>(() => {
    const query = supabase
      .from("product")
      .select()
      .eq("store_id", storeId)
      .eq("is_active", true);
    return orderByName ? query.order("name", { ascending: true }) : query;
  });
}

/** Server-side: every active category of a store, ordered by name. */
export async function queryActiveCategories(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  storeId: string | number,
): Promise<Category[]> {
  return selectAll<Category>(() =>
    supabase
      .from("category")
      .select()
      .eq("store_id", storeId)
      .eq("is_active", true)
      .order("name", { ascending: true }),
  );
}
