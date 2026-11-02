"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { getSellerStoreId } from "@/lib/auth/session";
import { STOCK_ADJUSTMENT_SELECT } from "@/lib/queries/stock-adjustment";
import type { StockAdjustmentBulkCreateResult } from "@/server/stock-adjustment/types";
import type { StockAdjustmentListItem } from "@/types/stock-adjustment";
import { createClient } from "@/utils/supabase/server";

const stockAdjustmentLineSchema = z.object({
  product_id: z.union([z.string().min(1), z.number()]),
  previous_qty: z
    .number()
    .int("Current stock must be a whole number")
    .min(0, "Current stock must be 0 or greater"),
  actual_qty: z
    .number()
    .int("Actual stock must be a whole number")
    .min(0, "Actual stock must be 0 or greater"),
});

const createStockAdjustmentBulkSchema = z.object({
  stock_adjustment_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date is required"),
  reason: z.string().trim().min(1, "Reason is required").max(500),
  lines: z
    .array(stockAdjustmentLineSchema)
    .min(1, "Add at least one product with a stock difference"),
});

/**
 * Owners only. Adjustment records, new stock levels and stock history are
 * saved together by the create_stock_adjustment database function
 * (sql/atomic-writes.sql). It reads the real current stock itself, so the
 * previous_qty sent by the form is only used to skip unchanged lines.
 */
export async function createStockAdjustmentBulk(input: {
  stock_adjustment_date: string;
  reason: string;
  lines: {
    product_id: string | number;
    previous_qty: number;
    actual_qty: number;
  }[];
}): Promise<StockAdjustmentBulkCreateResult> {
  const parsed = createStockAdjustmentBulkSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Invalid stock adjustment data",
    };
  }

  const linesWithDiff = parsed.data.lines.filter(
    (line) => line.actual_qty - line.previous_qty !== 0,
  );

  if (linesWithDiff.length === 0) {
    return {
      success: false,
      error: "Enter an actual stock that differs from current stock",
    };
  }

  const sellerStore = await getSellerStoreId();
  if (!sellerStore.ok) {
    return { success: false, error: sellerStore.error };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: ids, error } = await supabase.rpc("create_stock_adjustment", {
    p_store_id: sellerStore.storeId,
    p_date: parsed.data.stock_adjustment_date,
    p_reason: parsed.data.reason,
    p_lines: linesWithDiff.map((line) => ({
      product_id: line.product_id,
      actual_qty: line.actual_qty,
    })),
  });

  if (error || !Array.isArray(ids)) {
    return {
      success: false,
      error: error?.message ?? "Could not create stock adjustment",
    };
  }

  const { data: rows, error: rowsError } = await supabase
    .from("stock_adjustment")
    .select(STOCK_ADJUSTMENT_SELECT)
    .in("id", ids);

  if (rowsError) {
    return {
      success: false,
      error: `Adjustment saved, but could not load it: ${rowsError.message}`,
    };
  }

  const byId = new Map(
    ((rows ?? []) as unknown as StockAdjustmentListItem[]).map((row) => [
      String(row.id),
      row,
    ]),
  );

  const created = (ids as (string | number)[])
    .map((id) => byId.get(String(id)))
    .filter((row): row is StockAdjustmentListItem => row !== undefined)
    .map((row) => ({
      ...row,
      previous_qty: Number(row.previous_qty),
      actual_qty: Number(row.actual_qty),
      difference: Number(row.difference),
    }));

  return { success: true, data: created };
}
