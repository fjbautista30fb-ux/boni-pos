import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import type { UserProfile } from "@/types/user";
import { createClient } from "@/utils/supabase/server";

type UserRow = {
  role: string;
  is_active: boolean;
  name: string | null;
  store_id: string | number | null;
};

export async function getSessionProfile(): Promise<UserProfile | null> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("user")
    .select("role, is_active, name, store_id")
    .eq("uuid", user.id)
    .single();

  const row = profile as UserRow | null;
  if (!row || row.is_active !== true) return null;

  return {
    uuid: user.id,
    role: row.role,
    isActive: true,
    name: row.name,
    storeId: row.store_id,
  };
}

/** For seller pages: redirects if missing/inactive/no store. */
export async function requireSellerStoreId(): Promise<string | number> {
  const profile = await getSessionProfile();

  if (!profile || profile.role !== "seller") {
    redirect("/login");
  }

  if (profile.storeId === null || profile.storeId === "") {
    redirect("/login");
  }

  return profile.storeId;
}

/**
 * For server actions: returns the seller's store_id, or an error string.
 * Does not redirect.
 */
export async function getSellerStoreId(): Promise<
  { ok: true; storeId: string | number } | { ok: false; error: string }
> {
  const profile = await getSessionProfile();

  if (!profile) {
    return { ok: false, error: "Not authenticated" };
  }

  if (profile.role !== "seller") {
    return { ok: false, error: "Seller access required" };
  }

  if (profile.storeId === null || profile.storeId === "") {
    return { ok: false, error: "No store assigned to this account" };
  }

  return { ok: true, storeId: profile.storeId };
}
