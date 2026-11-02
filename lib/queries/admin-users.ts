import type { AdminUser } from "@/types/admin-user";
import { createAdminClient } from "@/utils/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

type UserRow = {
  uuid: string;
  role: string;
  is_active: boolean;
  name: string | null;
};

function toAdminUser(
  row: UserRow,
  email: string | null,
  storeIds: (string | number)[],
): AdminUser {
  return {
    id: row.uuid,
    email,
    name: row.name,
    role: row.role === "admin" ? "admin" : "seller",
    is_active: row.is_active,
    store_ids: storeIds,
  };
}

/** Service-role read; call only after requireAdmin(). */
export async function fetchAdminUsers(): Promise<AdminUser[]> {
  const admin = createAdminClient();

  const [authResult, rowsResult, linksResult] = await Promise.all([
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    admin.from("user").select("uuid, role, is_active, name"),
    admin.from("user_store").select("user_id, store_id"),
  ]);

  const emails = new Map(
    (authResult.data?.users ?? []).map((user) => [user.id, user.email ?? null]),
  );

  const storesByUser = new Map<string, (string | number)[]>();
  for (const link of linksResult.data ?? []) {
    const list = storesByUser.get(link.user_id) ?? [];
    list.push(link.store_id);
    storesByUser.set(link.user_id, list);
  }

  return ((rowsResult.data ?? []) as UserRow[])
    .map((row) =>
      toAdminUser(row, emails.get(row.uuid) ?? null, storesByUser.get(row.uuid) ?? []),
    )
    .sort((a, b) =>
      (a.name ?? a.email ?? "").localeCompare(b.name ?? b.email ?? ""),
    );
}

export async function fetchAdminUserById(
  admin: AdminClient,
  id: string,
): Promise<AdminUser | null> {
  const [authResult, rowResult, linksResult] = await Promise.all([
    admin.auth.admin.getUserById(id),
    admin.from("user").select("uuid, role, is_active, name").eq("uuid", id).single(),
    admin.from("user_store").select("store_id").eq("user_id", id),
  ]);

  if (!rowResult.data) return null;

  return toAdminUser(
    rowResult.data as UserRow,
    authResult.data?.user?.email ?? null,
    (linksResult.data ?? []).map((link) => link.store_id),
  );
}
