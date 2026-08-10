"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { getSessionProfile } from "@/lib/auth/session";
import { STOCK_IN_SELECT } from "@/lib/queries/stock-in";
import type { StockInBulkCreateResult } from "@/server/stock-in/types";
import type { StockInListItem } from "@/types/stock-in";
import { createClient } from "@/utils/supabase/server";

const PRODUCT_SELECT =
  "id, sku, name, description, cost, price, stock_qty, threshold, store_id, category_id, is_active, image_url";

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
  const created: StockInListItem[] = [];

  for (const line of parsed.data.lines) {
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

    const { data: stockInRow, error: stockInError } = await supabase
      .from("stock_in")
      .insert({
        store_id: product.store_id,
        product_id: product.id,
        qty: line.qty,
        unit_cost: line.unit_cost,
        stock_in_date: parsed.data.stock_in_date,
      })
      .select(STOCK_IN_SELECT)
      .single();

    if (stockInError || !stockInRow) {
      return {
        success: false,
        error: stockInError?.message ?? "Could not create stock in record",
      };
    }

    const currentQty = Number(product.stock_qty);
    const newQty = currentQty + line.qty;

    let updateQuery = supabase
      .from("product")
      .update({
        stock_qty: newQty,
        cost: line.unit_cost,
      })
      .eq("id", product.id);

    if (profile.role === "seller") {
      updateQuery = updateQuery.eq("store_id", profile.storeId);
    }

    const { error: updateError } = await updateQuery;

    if (updateError) {
      return {
        success: false,
        error: `Stock in saved, but stock update failed: ${updateError.message}`,
      };
    }

    const { error: movementError } = await supabase
      .from("stock_movement")
      .insert({
        product_id: product.id,
        store_id: product.store_id,
        type: "restock",
        quantity: line.qty,
        balance_after: newQty,
        reference_type: "stock_in",
        reference_id: stockInRow.id,
        note: null,
      });

    if (movementError) {
      return {
        success: false,
        error: `Stock updated, but movement log failed: ${movementError.message}`,
      };
    }

    const row = stockInRow as StockInListItem;
    created.push({
      ...row,
      qty: Number(row.qty),
      unit_cost: Number(row.unit_cost),
      total: Number(row.total),
    });
  }

  const totalsByStore = new Map<string, { storeId: string | number; total: number; count: number }>();

  for (const row of created) {
    const key = String(row.store_id);
    const current = totalsByStore.get(key) ?? {
      storeId: row.store_id,
      total: 0,
      count: 0,
    };
    current.total += Number(row.total);
    current.count += 1;
    totalsByStore.set(key, current);
  }

  for (const { storeId, total, count } of totalsByStore.values()) {
    if (total <= 0) continue;

    const { error: cashError } = await supabase.from("cash_transaction").insert({
      store_id: storeId,
      type: "stock_in",
      direction: "OUT",
      amount: total,
      date: parsed.data.stock_in_date,
      note: `Stock in (${count} ${count === 1 ? "item" : "items"})`,
    });

    if (cashError) {
      return {
        success: false,
        error: `Stock in saved, but cash ledger failed: ${cashError.message}`,
      };
    }
  }

  return { success: true, data: created };
}
