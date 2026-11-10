import type { SupabaseClient } from "@supabase/supabase-js";
import type { StockMovementListItem } from "@/types/stock-movement";

export const STOCK_MOVEMENT_SELECT =
  "id, product_id, store_id, type, quantity, balance_after, reference_type, reference_id, note, created_at, product:product_id(name, sku)";

export const STOCK_MOVEMENT_LIMIT = 200;

export async function queryStockMovements(
  supabase: SupabaseClient,
  storeId?: string | number | null,
): Promise<StockMovementListItem[]> {
  let query = supabase
    .from("stock_movement")
    .select(STOCK_MOVEMENT_SELECT)
    .order("created_at", { ascending: false })
    .limit(STOCK_MOVEMENT_LIMIT);

  if (storeId !== undefined && storeId !== null && storeId !== "") {
    query = query.eq("store_id", storeId);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as StockMovementListItem[];
}
