"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { getSessionProfile } from "@/lib/auth/session";
import type { ProductBulkDeactivateResult } from "@/server/products/types";
import { createClient } from "@/utils/supabase/server";

const bulkDeactivateSchema = z.object({
  ids: z
    .array(z.union([z.string().min(1), z.number()]))
    .min(1, "Select at least one product to remove"),
});

export async function deactivateProductsBulk(input: {
  ids: (string | number)[];
}): Promise<ProductBulkDeactivateResult> {
  const parsed = bulkDeactivateSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid bulk remove data",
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

  let query = supabase
    .from("product")
    .update({ is_active: false })
    .in("id", parsed.data.ids);

  if (profile.role === "seller") {
    query = query.eq("store_id", profile.storeId);
  }

  const { data, error } = await query.select("id");

  if (error) {
    return { success: false, error: error.message };
  }

  const deactivatedIds = (data ?? []).map((row) => row.id as string | number);

  if (deactivatedIds.length === 0) {
    return { success: false, error: "Could not remove any products" };
  }

  return { success: true, data: deactivatedIds };
}
