import { StockAdjustmentPage } from "@/components/stock-adjustment/stock-adjustment-page";
import { requireSellerStoreId } from "@/lib/auth/session";
import { queryActiveProducts } from "@/lib/queries/products";
import { queryStockAdjustments } from "@/lib/queries/stock-adjustment";
import type { StockAdjustmentListItem } from "@/types/stock-adjustment";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page() {
  const storeId = await requireSellerStoreId();
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const [products, adjustments] = await Promise.all([
    queryActiveProducts(supabase, storeId, true),
    queryStockAdjustments(supabase, storeId).catch(
      () => [] as StockAdjustmentListItem[],
    ),
  ]);

  return (
    <StockAdjustmentPage
      initialAdjustments={adjustments}
      products={products}
    />
  );
}
