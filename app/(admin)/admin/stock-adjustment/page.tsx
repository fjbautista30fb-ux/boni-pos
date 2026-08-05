import { StockAdjustmentPage } from "@/components/stock-adjustment/stock-adjustment-page";
import { queryStockAdjustments } from "@/lib/queries/stock-adjustment";
import type { Product } from "@/types/product";
import type { StockAdjustmentListItem } from "@/types/stock-adjustment";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const [{ data: product }, adjustments] = await Promise.all([
    supabase
      .from("product")
      .select()
      .eq("is_active", true)
      .order("name", { ascending: true }),
    queryStockAdjustments(supabase).catch(
      () => [] as StockAdjustmentListItem[],
    ),
  ]);

  return (
    <StockAdjustmentPage
      initialAdjustments={adjustments}
      products={(product ?? []) as Product[]}
    />
  );
}
