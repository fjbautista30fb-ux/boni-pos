"use server";

import { cookies } from "next/headers";

import {
  bulkProductFormSchema,
  normalizeBulkCategoryId,
} from "@/components/form/bulk-product-form-schema";
import { getSessionProfile } from "@/lib/auth/session";
import type { ProductBulkCreateResult } from "@/server/products/types";
import { createClient } from "@/utils/supabase/server";

const PRODUCT_SELECT =
  "id, sku, name, description, cost, price, stock_qty, threshold, store_id, category_id, is_active, image_url";

export async function createProductsBulk(input: {
  store_id: string | number;
  rows: {
    sku?: string;
    name: string;
    cost: number;
    price: number;
    stock_qty: number;
    threshold?: number;
    category_id?: string | number | null;
    note?: string;
    image_url?: string | null;
  }[];
}): Promise<ProductBulkCreateResult> {
  const parsed = bulkProductFormSchema.safeParse(input);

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
    .insert(
      parsed.data.rows.map((row) => ({
        sku: row.sku || null,
        name: row.name,
        description: row.note || null,
        cost: row.cost,
        price: row.price,
        stock_qty: row.stock_qty,
        threshold: row.threshold === undefined ? null : row.threshold,
        category_id: normalizeBulkCategoryId(row.category_id),
        store_id: storeId,
        is_active: true,
        image_url: row.image_url ?? null,
      })),
    )
    .select(PRODUCT_SELECT);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data: data ?? [] };
}
