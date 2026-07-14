"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { getSessionProfile } from "@/lib/auth/session";
import type { ProductDeleteResult } from "@/server/products/types";
import { createClient } from "@/utils/supabase/server";

const deleteProductSchema = z.object({
  id: z.union([z.string().min(1), z.number()]),
});

export async function deleteProduct(input: {
  id: string | number;
}): Promise<ProductDeleteResult> {
  const parsed = deleteProductSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid product id",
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

  let query = supabase.from("product").delete().eq("id", parsed.data.id);

  if (profile.role === "seller") {
    query = query.eq("store_id", profile.storeId);
  }

  const { error } = await query;

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data: { id: parsed.data.id } };
}
