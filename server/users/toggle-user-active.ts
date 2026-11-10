"use server";

import { z } from "zod";

import { getAdminContext } from "@/lib/auth/session";
import { fetchAdminUserById } from "@/lib/queries/admin-users";
import { countOtherActiveAdmins } from "@/lib/users/admin-helpers";
import type { UserActionResult } from "@/server/users/types";
import { createAdminClient } from "@/utils/supabase/admin";

const toggleUserActiveSchema = z.object({
  id: z.string().min(1),
  is_active: z.boolean(),
});

export async function toggleUserActive(input: {
  id: string;
  is_active: boolean;
}): Promise<UserActionResult> {
  const adminContext = await getAdminContext();
  if (!adminContext.ok) {
    return { success: false, error: adminContext.error };
  }

  const parsed = toggleUserActiveSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid user data",
    };
  }

  const admin = createAdminClient();

  if (!parsed.data.is_active) {
    if (parsed.data.id === adminContext.profile.uuid) {
      return { success: false, error: "You cannot deactivate your own account" };
    }

    const { data: target } = await admin
      .from("user")
      .select("role")
      .eq("uuid", parsed.data.id)
      .single();

    if (
      target?.role === "admin" &&
      (await countOtherActiveAdmins(admin, parsed.data.id)) === 0
    ) {
      return { success: false, error: "At least one active admin is required" };
    }
  }

  if (parsed.data.is_active) {
    const { data: target } = await admin
      .from("user")
      .select("status")
      .eq("uuid", parsed.data.id)
      .single();

    if (target?.status !== "approved") {
      return {
        success: false,
        error: "Approve this signup request before activating the user",
      };
    }
  }

  const { error } = await admin
    .from("user")
    .update({ is_active: parsed.data.is_active })
    .eq("uuid", parsed.data.id);

  if (error) {
    return { success: false, error: error.message };
  }

  const user = await fetchAdminUserById(admin, parsed.data.id);
  if (!user) {
    return { success: false, error: "User not found" };
  }

  return { success: true, data: user };
}
