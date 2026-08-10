"use server";

import { cookies } from "next/headers";

import {
  normalizeCategoryId,
  productFormSchema,
} from "@/components/form/product-form-schema";
import { getSessionProfile } from "@/lib/auth/session";
import type { ProductActionResult } from "@/server/products/types";
import { createClient } from "@/utils/supabase/server";

const PRODUCT_SELECT =
  "id, sku, name, description, cost, price, stock_qty, threshold, store_id, category_id, is_active, image_url";

export async function createProduct(input: {
  sku?: string;
  name: string;
  description?: string;
  cost: number;
  price: number;
  stock_qty: number;
  threshold?: number;
  category_id?: string | number | null;
  store_id: string | number;
  image_url?: string | null;
}): Promise<ProductActionResult> {
  const parsed = productFormSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid product data",
    };
  }

  const profile = await getSessionProfile();
  if (!profile) {
    return { success: false, error: "Not authenticated" };
  }

  let storeId = parsed.data.store_id;
  if (profile.role === "seller") {
    if (profile.storeId === null || profile.storeId === "") {
      return { success: false, error: "No store assigned to this account" };
    }
    storeId = profile.storeId;
  } else if (profile.role !== "admin") {
    return { success: false, error: "Unauthorized" };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data, error } = await supabase
    .from("product")
    .insert({
      sku: parsed.data.sku || null,
      name: parsed.data.name,
      description: parsed.data.description || null,
      cost: parsed.data.cost,
      price: parsed.data.price,
      stock_qty: parsed.data.stock_qty,
      threshold:
        parsed.data.threshold === undefined ? null : parsed.data.threshold,
      category_id: normalizeCategoryId(parsed.data.category_id),
      store_id: storeId,
      is_active: true,
      image_url: parsed.data.image_url ?? null,
    })
    .select(PRODUCT_SELECT)
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data: data };
}
