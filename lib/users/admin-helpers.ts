import type { createAdminClient } from "@/utils/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

/** Replaces the user's store memberships (the user_store table). */
export async function syncUserStores(
  admin: AdminClient,
  userId: string,
  storeIds: (string | number)[],
): Promise<string | null> {
  const ids = [...new Set(storeIds.map(String))];

  const { error: deleteError } = await admin
    .from("user_store")
    .delete()
    .eq("user_id", userId);
  if (deleteError) return deleteError.message;

  if (ids.length > 0) {
    const { error: insertError } = await admin
      .from("user_store")
      .insert(ids.map((storeId) => ({ user_id: userId, store_id: storeId })));
    if (insertError) return insertError.message;
  }

  return null;
}

/** Active admins other than `excludeId`. Used to never lock everyone out. */
export async function countOtherActiveAdmins(
  admin: AdminClient,
  excludeId: string,
): Promise<number> {
  const { count } = await admin
    .from("user")
    .select("uuid", { count: "exact", head: true })
    .eq("role", "admin")
    .eq("is_active", true)
    .neq("uuid", excludeId);
  return count ?? 0;
}
