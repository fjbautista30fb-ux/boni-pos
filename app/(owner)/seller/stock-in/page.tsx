import { StockInPage } from "@/components/stock-in/stock-in-page";
import { requireSellerStoreId } from "@/lib/auth/session";
import { queryActiveProducts } from "@/lib/queries/products";
import { queryStockIns } from "@/lib/queries/stock-in";
import type { StockInListItem } from "@/types/stock-in";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page() {
  const storeId = await requireSellerStoreId();
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const [products, stockIns] = await Promise.all([
    queryActiveProducts(supabase, storeId, true),
    queryStockIns(supabase, storeId).catch(() => [] as StockInListItem[]),
  ]);

  return <StockInPage initialStockIns={stockIns} products={products} />;
}
