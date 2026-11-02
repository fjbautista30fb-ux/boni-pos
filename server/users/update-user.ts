"use server";

import { userUpdateSchema } from "@/components/form/user-form-schema";
import { getAdminContext } from "@/lib/auth/session";
import { fetchAdminUserById } from "@/lib/queries/admin-users";
import {
  countOtherActiveAdmins,
  syncUserStores,
} from "@/lib/users/admin-helpers";
import type { UserActionResult } from "@/server/users/types";
import { createAdminClient } from "@/utils/supabase/admin";

export async function updateUser(input: {
  id: string;
  name: string;
  role: "admin" | "seller";
  store_ids: string[];
  password?: string;
}): Promise<UserActionResult> {
  const adminContext = await getAdminContext();
  if (!adminContext.ok) {
    return { success: false, error: adminContext.error };
  }

  const parsed = userUpdateSchema.safeParse(input);
  if (!parsed.success || !input.id) {
    return {
      success: false,
      error: parsed.success
        ? "Missing user id"
        : (parsed.error.issues[0]?.message ?? "Invalid user data"),
    };
  }

  const { name, role, password } = parsed.data;
  const storeIds = role === "seller" ? parsed.data.store_ids : [];
  const admin = createAdminClient();

  const { data: existing } = await admin
    .from("user")
    .select("role, is_active")
    .eq("uuid", input.id)
    .single();

  if (!existing) {
    return { success: false, error: "User not found" };
  }

  if (existing.role === "admin" && role !== "admin") {
    if (input.id === adminContext.profile.uuid) {
      return { success: false, error: "You cannot remove your own admin role" };
    }
    if (existing.is_active && (await countOtherActiveAdmins(admin, input.id)) === 0) {
      return { success: false, error: "At least one active admin is required" };
    }
  }

  const { error: updateError } = await admin
    .from("user")
    .update({ name, role })
    .eq("uuid", input.id);
  if (updateError) {
    return { success: false, error: updateError.message };
  }

  const storeError = await syncUserStores(admin, input.id, storeIds);
  if (storeError) {
    return { success: false, error: storeError };
  }

  if (password) {
    const { error: passwordError } = await admin.auth.admin.updateUserById(
      input.id,
      { password },
    );
    if (passwordError) {
      return {
        success: false,
        error: `Saved, but the password was not changed: ${passwordError.message}`,
      };
    }
  }

  const user = await fetchAdminUserById(admin, input.id);
  if (!user) {
    return { success: false, error: "User updated but could not be loaded" };
  }

  return { success: true, data: user };
}
