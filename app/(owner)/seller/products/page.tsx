import { requireSellerStoreId } from "@/lib/auth/session";
import { queryStockMovements } from "@/lib/queries/stock-movements";
import { ProductManagementPage } from "@/components/management/product-management-page";
import type { Product } from "@/types/product";
import type { StockMovementListItem } from "@/types/stock-movement";
import type { Store } from "@/types/store";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page() {
  const storeId = await requireSellerStoreId();
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const [{ data: product }, { data: store }, movements] = await Promise.all([
    supabase.from("product").select().eq("store_id", storeId),
    supabase.from("store").select().eq("id", storeId),
    queryStockMovements(supabase, storeId).catch(() => [] as StockMovementListItem[]),
  ]);

  return (
    <ProductManagementPage
      initialProducts={(product ?? []) as Product[]}
      initialMovements={movements}
      stores={(store ?? []) as Store[]}
      lockedStoreId={storeId}
    />
  );
}
