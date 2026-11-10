"use server";

import { userCreateSchema } from "@/components/form/user-form-schema";
import { getAdminContext } from "@/lib/auth/session";
import { fetchAdminUserById } from "@/lib/queries/admin-users";
import { syncUserStores } from "@/lib/users/admin-helpers";
import type { UserActionResult } from "@/server/users/types";
import { createAdminClient } from "@/utils/supabase/admin";

export async function createUser(input: {
  email: string;
  password: string;
  name: string;
  role: "admin" | "seller";
  store_ids: string[];
}): Promise<UserActionResult> {
  const adminContext = await getAdminContext();
  if (!adminContext.ok) {
    return { success: false, error: adminContext.error };
  }

  const parsed = userCreateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid user data",
    };
  }

  const { email, password, name, role } = parsed.data;
  const storeIds = role === "seller" ? parsed.data.store_ids : [];
  const admin = createAdminClient();

  const { data: created, error: authError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (authError || !created.user) {
    return {
      success: false,
      error: authError?.message ?? "Could not create the login",
    };
  }

  const userId = created.user.id;

  // The auth.users trigger already created a pending seller row; promote it.
  const { error: profileError } = await admin
    .from("user")
    .upsert(
      { uuid: userId, role, is_active: true, status: "approved", name },
      { onConflict: "uuid" },
    );

  if (profileError) {
    await admin.auth.admin.deleteUser(userId);
    return { success: false, error: profileError.message };
  }

  const storeError = await syncUserStores(admin, userId, storeIds);
  if (storeError) {
    await admin.auth.admin.deleteUser(userId); // cascades to user / user_store
    return { success: false, error: storeError };
  }

  const user = await fetchAdminUserById(admin, userId);
  if (!user) {
    return { success: false, error: "User created but could not be loaded" };
  }

  return { success: true, data: user };
}
