"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { getSessionProfile } from "@/lib/auth/session";
import { STOCK_ADJUSTMENT_SELECT } from "@/lib/queries/stock-adjustment";
import type { StockAdjustmentBulkCreateResult } from "@/server/stock-adjustment/types";
import type { StockAdjustmentListItem } from "@/types/stock-adjustment";
import { createClient } from "@/utils/supabase/server";

const PRODUCT_SELECT =
  "id, sku, name, description, cost, price, stock_qty, threshold, store_id, category_id, is_active, image_url";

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

  const profile = await getSessionProfile();
  if (!profile) {
    return { success: false, error: "Not authenticated" };
  }

  if (profile.role !== "admin" && profile.role !== "seller") {
    return { success: false, error: "Unauthorized" };
  }

  if (
    profile.role === "seller" &&
    (profile.storeId === null || profile.storeId === "")
  ) {
    return { success: false, error: "No store assigned to this account" };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const created: StockAdjustmentListItem[] = [];
  const reason = parsed.data.reason.trim();

  for (const line of linesWithDiff) {
    let productQuery = supabase
      .from("product")
      .select(PRODUCT_SELECT)
      .eq("id", line.product_id)
      .eq("is_active", true);

    if (profile.role === "seller") {
      productQuery = productQuery.eq("store_id", profile.storeId);
    }

    const { data: product, error: productError } =
      await productQuery.single();

    if (productError || !product) {
      return {
        success: false,
        error:
          productError?.message ??
          `Product not found for id ${line.product_id}`,
      };
    }

    const previousQty = Number(product.stock_qty);
    const difference = line.actual_qty - previousQty;

    if (difference === 0) {
      continue;
    }

    const { data: adjustmentRow, error: adjustmentError } = await supabase
      .from("stock_adjustment")
      .insert({
        store_id: product.store_id,
        product_id: product.id,
        previous_qty: previousQty,
        actual_qty: line.actual_qty,
        reason,
        stock_adjustment_date: parsed.data.stock_adjustment_date,
      })
      .select(STOCK_ADJUSTMENT_SELECT)
      .single();

    if (adjustmentError || !adjustmentRow) {
      return {
        success: false,
        error:
          adjustmentError?.message ?? "Could not create stock adjustment",
      };
    }

    let updateQuery = supabase
      .from("product")
      .update({ stock_qty: line.actual_qty })
      .eq("id", product.id);

    if (profile.role === "seller") {
      updateQuery = updateQuery.eq("store_id", profile.storeId);
    }

    const { error: updateError } = await updateQuery;

    if (updateError) {
      return {
        success: false,
        error: `Adjustment saved, but stock update failed: ${updateError.message}`,
      };
    }

    const { error: movementError } = await supabase
      .from("stock_movement")
      .insert({
        product_id: product.id,
        store_id: product.store_id,
        type: "adjustment",
        quantity: difference,
        balance_after: line.actual_qty,
        reference_type: "stock_adjustment",
        reference_id: adjustmentRow.id,
        note: reason,
      });

    if (movementError) {
      return {
        success: false,
        error: `Stock updated, but movement log failed: ${movementError.message}`,
      };
    }

    const row = adjustmentRow as StockAdjustmentListItem;
    created.push({
      ...row,
      previous_qty: Number(row.previous_qty),
      actual_qty: Number(row.actual_qty),
      difference: Number(row.difference),
    });
  }

  if (created.length === 0) {
    return {
      success: false,
      error: "No stock changes to save",
    };
  }

  return { success: true, data: created };
}
