import type { SupabaseClient } from "@supabase/supabase-js";
import { selectAll } from "@/lib/queries/paginate";
import type { StockInListItem } from "@/types/stock-in";

export const STOCK_IN_SELECT =
  "id, store_id, product_id, qty, unit_cost, total, stock_in_date, created_at, product:product_id(name, sku)";

export async function queryStockIns(
  supabase: SupabaseClient,
  storeId?: string | number | null,
): Promise<StockInListItem[]> {
  const rows = await selectAll<StockInListItem>(() => {
    let query = supabase
      .from("stock_in")
      .select(STOCK_IN_SELECT)
      .order("stock_in_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (storeId !== undefined && storeId !== null && storeId !== "") {
      query = query.eq("store_id", storeId);
    }
    return query;
  });

  return rows.map((row) => ({
    ...row,
    qty: Number(row.qty),
    unit_cost: Number(row.unit_cost),
    total: Number(row.total),
  }));
}
