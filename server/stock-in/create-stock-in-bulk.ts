"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { getSellerStoreId } from "@/lib/auth/session";
import { STOCK_IN_SELECT } from "@/lib/queries/stock-in";
import type { StockInBulkCreateResult } from "@/server/stock-in/types";
import type { StockInListItem } from "@/types/stock-in";
import { createClient } from "@/utils/supabase/server";

const stockInLineSchema = z.object({
  product_id: z.union([z.string().min(1), z.number()]),
  qty: z
    .number()
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1"),
  unit_cost: z.number().min(0, "Cost must be 0 or greater"),
});

const createStockInBulkSchema = z.object({
  stock_in_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date is required"),
  lines: z
    .array(stockInLineSchema)
    .min(1, "Add at least one product with quantity"),
});

/**
 * Owners only: stock in spends the owner's cash. Stock records, stock levels,
 * stock history and the cash-out entry are saved together by the
 * create_stock_in database function (sql/atomic-writes.sql).
 */
export async function createStockInBulk(input: {
  stock_in_date: string;
  lines: {
    product_id: string | number;
    qty: number;
    unit_cost: number;
  }[];
}): Promise<StockInBulkCreateResult> {
  const parsed = createStockInBulkSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid stock in data",
    };
  }

  const sellerStore = await getSellerStoreId();
  if (!sellerStore.ok) {
    return { success: false, error: sellerStore.error };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: ids, error } = await supabase.rpc("create_stock_in", {
    p_store_id: sellerStore.storeId,
    p_date: parsed.data.stock_in_date,
    p_lines: parsed.data.lines,
  });

  if (error || !Array.isArray(ids)) {
    return {
      success: false,
      error: error?.message ?? "Could not create stock in record",
    };
  }

  const { data: rows, error: rowsError } = await supabase
    .from("stock_in")
    .select(STOCK_IN_SELECT)
    .in("id", ids);

  if (rowsError) {
    return {
      success: false,
      error: `Stock in saved, but could not load it: ${rowsError.message}`,
    };
  }

  const byId = new Map(
    ((rows ?? []) as unknown as StockInListItem[]).map((row) => [
      String(row.id),
      row,
    ]),
  );

  const created = (ids as (string | number)[])
    .map((id) => byId.get(String(id)))
    .filter((row): row is StockInListItem => row !== undefined)
    .map((row) => ({
      ...row,
      qty: Number(row.qty),
      unit_cost: Number(row.unit_cost),
      total: Number(row.total),
    }));

  return { success: true, data: created };
}
