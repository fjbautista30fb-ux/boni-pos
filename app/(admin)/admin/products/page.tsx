import { StoreChooserPage } from "@/components/admin/store-chooser-page";
import { StoreContextBar } from "@/components/admin/store-context-bar";
import { ProductManagementPage } from "@/components/management/product-management-page";
import { requireAdmin } from "@/lib/auth/session";
import { countByStore, resolveStoreScope } from "@/lib/admin/store-scope";
import { queryActiveCategories, queryActiveProducts } from "@/lib/queries/products";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

const BASE_PATH = "/admin/products";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const { stores, store } = await resolveStoreScope(supabase, await searchParams);

  if (!store) {
    const counts = await countByStore(supabase, "product", stores);
    return (
      <StoreChooserPage
        title="Products"
        description="Choose a store to browse its products"
        basePath={BASE_PATH}
        items={stores.map((item) => {
          const count = counts.get(String(item.id)) ?? 0;
          return {
            id: item.id,
            name: item.store_name,
            isActive: item.is_active,
            meta: `${count} ${count === 1 ? "product" : "products"}`,
          };
        })}
      />
    );
  }

  const [products, categories] = await Promise.all([
    queryActiveProducts(supabase, store.id),
    queryActiveCategories(supabase, store.id),
  ]);

  return (
    <div className="flex flex-1 flex-col">
      <StoreContextBar storeName={store.store_name} backHref={BASE_PATH} />
      <ProductManagementPage
        key={store.id}
        initialProducts={products}
        initialCategories={categories}
        stores={[store]}
        lockedStoreId={store.id}
        readOnly
      />
    </div>
  );
}
