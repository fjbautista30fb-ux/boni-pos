"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { getSessionProfile } from "@/lib/auth/session";
import type { ProductActionResult } from "@/server/products/types";
import { createClient } from "@/utils/supabase/server";

const PRODUCT_SELECT =
  "id, sku, name, description, cost, price, stock_qty, threshold, store_id, category_id, is_active, image_url";

const restockProductSchema = z.object({
  product_id: z.union([z.string().min(1), z.number()]),
  quantity: z
    .number()
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1"),
  note: z.string().trim().max(500, "Note is too long").optional(),
  cost: z.number().min(0, "Cost must be 0 or greater").optional(),
  price: z.number().min(0, "Price must be 0 or greater").optional(),
});

export async function restockProduct(input: {
  product_id: string | number;
  quantity: number;
  note?: string;
  cost?: number;
  price?: number;
}): Promise<ProductActionResult> {
  const parsed = restockProductSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid restock data",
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

  let productQuery = supabase
    .from("product")
    .select(PRODUCT_SELECT)
    .eq("id", parsed.data.product_id);

  if (profile.role === "seller") {
    productQuery = productQuery.eq("store_id", profile.storeId);
  }

  const { data: product, error: productError } =
    await productQuery.single();

  if (productError || !product) {
    return {
      success: false,
      error: productError?.message ?? "Product not found",
    };
  }

  const currentQty = Number(product.stock_qty);
  const newQty = currentQty + parsed.data.quantity;

  const updatePayload: {
    stock_qty: number;
    cost?: number;
    price?: number;
  } = { stock_qty: newQty };

  if (parsed.data.cost !== undefined) {
    updatePayload.cost = parsed.data.cost;
  }

  if (parsed.data.price !== undefined) {
    updatePayload.price = parsed.data.price;
  }

  let updateQuery = supabase
    .from("product")
    .update(updatePayload)
    .eq("id", product.id);

  if (profile.role === "seller") {
    updateQuery = updateQuery.eq("store_id", profile.storeId);
  }

  const { data: updated, error: updateError } = await updateQuery
    .select(PRODUCT_SELECT)
    .single();

  if (updateError || !updated) {
    return {
      success: false,
      error: updateError?.message ?? "Could not update stock",
    };
  }

  const note =
    parsed.data.note && parsed.data.note.length > 0
      ? parsed.data.note
      : null;

  const { error: movementError } = await supabase
    .from("stock_movement")
    .insert({
      product_id: product.id,
      store_id: product.store_id,
      type: "restock",
      quantity: parsed.data.quantity,
      balance_after: newQty,
      reference_type: null,
      reference_id: null,
      note,
    });

  if (movementError) {
    return {
      success: false,
      error: `Stock updated, but movement log failed: ${movementError.message}`,
    };
  }

  return { success: true, data: updated };
}
