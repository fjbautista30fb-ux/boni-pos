import type { AdminUser, UserStatus } from "@/types/admin-user";
import { createAdminClient } from "@/utils/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

type UserRow = {
  uuid: string;
  role: string;
  is_active: boolean;
  name: string | null;
  status: string;
  requested_store_id: string | number | null;
};

const USER_SELECT = "uuid, role, is_active, name, status, requested_store_id";

function toStatus(value: string): UserStatus {
  return value === "pending" || value === "rejected" ? value : "approved";
}

function toAdminUser(
  row: UserRow,
  auth: { email: string | null; confirmed: boolean },
  storeIds: (string | number)[],
  storeNames: Map<string, string>,
): AdminUser {
  return {
    id: row.uuid,
    email: auth.email,
    name: row.name,
    role: row.role === "admin" ? "admin" : "seller",
    is_active: row.is_active,
    status: toStatus(row.status),
    email_confirmed: auth.confirmed,
    requested_store_id: row.requested_store_id,
    requested_store_name:
      row.requested_store_id === null
        ? null
        : (storeNames.get(String(row.requested_store_id)) ?? null),
    store_ids: storeIds,
  };
}

/** Service-role read; call only after requireAdmin(). */
export async function fetchAdminUsers(): Promise<AdminUser[]> {
  const admin = createAdminClient();

  const [authResult, rowsResult, linksResult, storesResult] = await Promise.all([
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    admin.from("user").select(USER_SELECT),
    admin.from("user_store").select("user_id, store_id"),
    admin.from("store").select("id, store_name"),
  ]);

  const authById = new Map(
    (authResult.data?.users ?? []).map((user) => [
      user.id,
      { email: user.email ?? null, confirmed: Boolean(user.email_confirmed_at) },
    ]),
  );

  const storeNames = new Map(
    (storesResult.data ?? []).map((store) => [
      String(store.id),
      store.store_name as string,
    ]),
  );

  const storesByUser = new Map<string, (string | number)[]>();
  for (const link of linksResult.data ?? []) {
    const list = storesByUser.get(link.user_id) ?? [];
    list.push(link.store_id);
    storesByUser.set(link.user_id, list);
  }

  return ((rowsResult.data ?? []) as UserRow[])
    .map((row) =>
      toAdminUser(
        row,
        authById.get(row.uuid) ?? { email: null, confirmed: false },
        storesByUser.get(row.uuid) ?? [],
        storeNames,
      ),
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
    admin.from("user").select(USER_SELECT).eq("uuid", id).single(),
    admin.from("user_store").select("store_id").eq("user_id", id),
  ]);

  if (!rowResult.data) return null;

  const row = rowResult.data as UserRow;
  const storeNames = new Map<string, string>();
  if (row.requested_store_id !== null) {
    const { data: store } = await admin
      .from("store")
      .select("id, store_name")
      .eq("id", row.requested_store_id)
      .maybeSingle();
    if (store) storeNames.set(String(store.id), store.store_name as string);
  }

  return toAdminUser(
    row,
    {
      email: authResult.data?.user?.email ?? null,
      confirmed: Boolean(authResult.data?.user?.email_confirmed_at),
    },
    (linksResult.data ?? []).map((link) => link.store_id),
    storeNames,
  );
}

/** Confirmed signup requests waiting for a decision. */
export async function countPendingSignups(): Promise<number> {
  const admin = createAdminClient();
  const { data: pending } = await admin
    .from("user")
    .select("uuid")
    .eq("status", "pending");

  const confirmed = await Promise.all(
    (pending ?? []).map(async (row) => {
      const { data } = await admin.auth.admin.getUserById(row.uuid);
      return Boolean(data.user?.email_confirmed_at);
    }),
  );
  return confirmed.filter(Boolean).length;
}
