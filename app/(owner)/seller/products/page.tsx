import { requireSellerStoreId } from "@/lib/auth/session";
import { ProductManagementPage } from "@/components/management/product-management-page";
import {
  queryActiveCategories,
  queryActiveProducts,
} from "@/lib/queries/products";
import type { Store } from "@/types/store";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page() {
  const storeId = await requireSellerStoreId();
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const [products, { data: store }, categories] = await Promise.all([
    queryActiveProducts(supabase, storeId),
    supabase.from("store").select().eq("id", storeId),
    queryActiveCategories(supabase, storeId),
  ]);

  return (
    <ProductManagementPage
      initialProducts={products}
      initialCategories={categories}
      stores={(store ?? []) as Store[]}
      lockedStoreId={storeId}
    />
  );
}
