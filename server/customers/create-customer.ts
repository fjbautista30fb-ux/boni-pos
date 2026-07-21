"use server";

import { cookies } from "next/headers";

import { customerFormSchema } from "@/components/form/customer-form-schema";
import { getSellerStoreId } from "@/lib/auth/session";
import { CUSTOMER_SELECT } from "@/lib/queries/customers";
import type { CustomerActionResult } from "@/server/customers/types";
import { createClient } from "@/utils/supabase/server";

export async function createCustomer(input: {
  name: string;
  phone?: string;
  note?: string;
}): Promise<CustomerActionResult> {
  const parsed = customerFormSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid customer data",
    };
  }

  const sellerStore = await getSellerStoreId();
  if (!sellerStore.ok) {
    return { success: false, error: sellerStore.error };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const phone =
    parsed.data.phone && parsed.data.phone.length > 0
      ? parsed.data.phone
      : null;
  const note =
    parsed.data.note && parsed.data.note.length > 0 ? parsed.data.note : null;

  const { data, error } = await supabase
    .from("customer")
    .insert({
      store_id: sellerStore.storeId,
      name: parsed.data.name,
      phone,
      note,
    })
    .select(CUSTOMER_SELECT)
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Could not create customer",
    };
  }

  return { success: true, data };
}
