"use server";

import { cookies } from "next/headers";

import { storeFormSchema } from "@/components/form/store-form-schema";
import { getAdminContext } from "@/lib/auth/session";
import type { StoreActionResult } from "@/server/stores/types";
import { createClient } from "@/utils/supabase/server";

export async function createStore(input: {
  store_name: string;
}): Promise<StoreActionResult> {
  const parsed = storeFormSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid store name",
    };
  }

  const admin = await getAdminContext();
  if (!admin.ok) {
    return { success: false, error: admin.error };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data, error } = await supabase
    .from("store")
    .insert({
      store_name: parsed.data.store_name,
      is_active: true,
    })
    .select("id, store_name, is_active")
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data: data };
}
