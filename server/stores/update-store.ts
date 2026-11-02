"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { storeFormSchema } from "@/components/form/store-form-schema";
import { getAdminContext } from "@/lib/auth/session";
import type { StoreActionResult } from "@/server/stores/types";
import { createClient } from "@/utils/supabase/server";

const updateStoreSchema = storeFormSchema.extend({
  id: z.union([z.string().min(1), z.number()]),
});

export async function updateStore(input: {
  id: string | number;
  store_name: string;
}): Promise<StoreActionResult> {
  const parsed = updateStoreSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid store data",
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
    .update({
      store_name: parsed.data.store_name,
    })
    .eq("id", parsed.data.id)
    .select("id, store_name, is_active")
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data: data };
}
