import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  ACTIVE_STORE_COOKIE,
  resolveActiveStoreId,
} from "@/lib/auth/active-store";
import type { Store } from "@/types/store";
import type { UserProfile } from "@/types/user";
import { createClient } from "@/utils/supabase/server";

type UserRow = {
  role: string;
  is_active: boolean;
  name: string | null;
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
    .select("role, is_active, name")
    .eq("uuid", user.id)
    .single();

  const row = profile as UserRow | null;
  if (!row || row.is_active !== true) return null;

  let storeIds: (string | number)[] = [];
  if (row.role === "seller") {
    const { data: links } = await supabase
      .from("user_store")
      .select("store_id")
      .eq("user_id", user.id)
      .order("store_id", { ascending: true });

    storeIds = (links ?? []).map((link) => link.store_id);
  }

  // Sellers work in one store at a time (the switcher cookie); admins have none.
  const storeId =
    row.role === "seller"
      ? resolveActiveStoreId(
          storeIds,
          cookieStore.get(ACTIVE_STORE_COOKIE)?.value,
        )
      : null;

  return {
    uuid: user.id,
    role: row.role,
    isActive: true,
    name: row.name,
    storeId,
    storeIds,
  };
}

/** Stores a seller can switch between, plus the active one. Null for non-sellers. */
export async function getSellerStoreContext(): Promise<{
  stores: Store[];
  activeStoreId: string | number;
} | null> {
  const profile = await getSessionProfile();
  if (!profile || profile.role !== "seller" || profile.storeId === null) {
    return null;
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const { data } = await supabase
    .from("store")
    .select("id, store_name, is_active")
    .in("id", profile.storeIds)
    .order("store_name", { ascending: true });

  return {
    stores: (data ?? []) as Store[],
    activeStoreId: profile.storeId,
  };
}

/**
 * For seller pages: redirects if missing/inactive/no store.
 * `storeId` is the active store; `storeIds` is every store the seller belongs to.
 */
export async function requireSellerContext(): Promise<{
  storeId: string | number;
  storeIds: (string | number)[];
}> {
  const profile = await getSessionProfile();

  if (!profile || profile.role !== "seller") {
    redirect("/login");
  }

  if (profile.storeId === null || profile.storeId === "") {
    redirect("/login");
  }

  return { storeId: profile.storeId, storeIds: profile.storeIds };
}

/** For seller pages: the active store id. */
export async function requireSellerStoreId(): Promise<string | number> {
  return (await requireSellerContext()).storeId;
}

/** For admin pages: redirects if not an active admin. */
export async function requireAdmin(): Promise<UserProfile> {
  const profile = await getSessionProfile();

  if (!profile || profile.role !== "admin") {
    redirect("/login");
  }

  return profile;
}

/** For server actions: returns the admin profile, or an error string. */
export async function getAdminContext(): Promise<
  { ok: true; profile: UserProfile } | { ok: false; error: string }
> {
  const profile = await getSessionProfile();

  if (!profile) {
    return { ok: false, error: "Not authenticated" };
  }

  if (profile.role !== "admin") {
    return { ok: false, error: "Admin access required" };
  }

  return { ok: true, profile };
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
