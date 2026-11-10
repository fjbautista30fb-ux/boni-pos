import type { SupabaseClient } from "@supabase/supabase-js";
import { selectAll } from "@/lib/queries/paginate";
import type { StockAdjustmentListItem } from "@/types/stock-adjustment";

export const STOCK_ADJUSTMENT_SELECT =
  "id, store_id, product_id, previous_qty, actual_qty, difference, reason, stock_adjustment_date, created_at, product:product_id(name, sku)";

export async function queryStockAdjustments(
  supabase: SupabaseClient,
  storeId?: string | number | null,
): Promise<StockAdjustmentListItem[]> {
  const rows = await selectAll<StockAdjustmentListItem>(() => {
    let query = supabase
      .from("stock_adjustment")
      .select(STOCK_ADJUSTMENT_SELECT)
      .order("stock_adjustment_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (storeId !== undefined && storeId !== null && storeId !== "") {
      query = query.eq("store_id", storeId);
    }
    return query;
  });

  return rows.map((row) => ({
    ...row,
    previous_qty: Number(row.previous_qty),
    actual_qty: Number(row.actual_qty),
    difference: Number(row.difference),
  }));
}
