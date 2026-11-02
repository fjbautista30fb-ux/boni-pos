"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { getAdminContext } from "@/lib/auth/session";
import type { StoreActionResult } from "@/server/stores/types";
import { createClient } from "@/utils/supabase/server";

const toggleStoreActiveSchema = z.object({
  id: z.union([z.string().min(1), z.number()]),
  is_active: z.boolean(),
});

export async function toggleStoreActive(input: {
  id: string | number;
  is_active: boolean;
}): Promise<StoreActionResult> {
  const parsed = toggleStoreActiveSchema.safeParse(input);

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
      is_active: parsed.data.is_active,
    })
    .eq("id", parsed.data.id)
    .select("id, store_name, is_active")
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data: data };
}
