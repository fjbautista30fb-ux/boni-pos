import { StockInPage } from "@/components/stock-in/stock-in-page";
import { requireSellerStoreId } from "@/lib/auth/session";
import { queryStockIns } from "@/lib/queries/stock-in";
import type { Product } from "@/types/product";
import type { StockInListItem } from "@/types/stock-in";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page() {
  const storeId = await requireSellerStoreId();
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const [{ data: product }, stockIns] = await Promise.all([
    supabase
      .from("product")
      .select()
      .eq("store_id", storeId)
      .eq("is_active", true)
      .order("name", { ascending: true }),
    queryStockIns(supabase, storeId).catch(() => [] as StockInListItem[]),
  ]);

  return (
    <StockInPage
      initialStockIns={stockIns}
      products={(product ?? []) as Product[]}
    />
  );
}
