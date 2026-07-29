"use server";

import { cookies } from "next/headers";

import { categoryFormSchema } from "@/components/form/category-form-schema";
import { getSessionProfile } from "@/lib/auth/session";
import type { Category } from "@/types/category";
import { createClient } from "@/utils/supabase/server";

const CATEGORY_SELECT =
  "id, store_id, name, description, icon, sort_order, is_active, created_at";

export type CategoryActionResult =
  | { success: true; data: Category }
  | { success: false; error: string };

export async function createCategory(input: {
  name: string;
  description?: string;
  icon?: string;
  store_id: string | number;
}): Promise<CategoryActionResult> {
  const parsed = categoryFormSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid category data",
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

  const { data: maxSortRow } = await supabase
    .from("category")
    .select("sort_order")
    .eq("store_id", storeId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextSortOrder =
    typeof maxSortRow?.sort_order === "number" ? maxSortRow.sort_order + 1 : 0;

  const { data, error } = await supabase
    .from("category")
    .insert({
      name: parsed.data.name,
      description: parsed.data.description || null,
      icon: parsed.data.icon,
      store_id: storeId,
      sort_order: nextSortOrder,
      is_active: true,
    })
    .select(CATEGORY_SELECT)
    .single();

  if (error) {
    if (error.code === "23505") {
      return {
        success: false,
        error: "A category with this name already exists for this store",
      };
    }
    return { success: false, error: error.message };
  }

  return { success: true, data: data as Category };
}
