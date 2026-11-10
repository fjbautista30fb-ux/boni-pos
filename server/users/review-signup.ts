"use server";

import { z } from "zod";

import { getAdminContext } from "@/lib/auth/session";
import { fetchAdminUserById } from "@/lib/queries/admin-users";
import type { UserActionResult } from "@/server/users/types";
import { createAdminClient } from "@/utils/supabase/admin";

const reviewSchema = z.object({
  id: z.string().min(1),
  decision: z.enum(["approve", "reject"]),
});

/**
 * Approves or rejects a seller sign-up request.
 * Approve: user becomes approved + active and the store they requested goes live.
 * Reject: user stays blocked; their requested store stays inactive, so an admin
 * can still reverse the decision later by approving.
 */
export async function reviewSignup(input: {
  id: string;
  decision: "approve" | "reject";
}): Promise<UserActionResult> {
  const adminContext = await getAdminContext();
  if (!adminContext.ok) {
    return { success: false, error: adminContext.error };
  }

  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid request" };
  }

  const { id, decision } = parsed.data;
  const admin = createAdminClient();

  const { data: target } = await admin
    .from("user")
    .select("role, status, requested_store_id")
    .eq("uuid", id)
    .single();

  if (!target) {
    return { success: false, error: "User not found" };
  }

  if (target.role !== "seller" || target.status === "approved") {
    return { success: false, error: "This is not a pending signup request" };
  }

  if (decision === "approve") {
    const { count } = await admin
      .from("user_store")
      .select("store_id", { count: "exact", head: true })
      .eq("user_id", id);

    if (!count) {
      return {
        success: false,
        error: "This request has no store. Edit the user and assign one first.",
      };
    }

    if (target.requested_store_id !== null) {
      const { error: storeError } = await admin
        .from("store")
        .update({ is_active: true })
        .eq("id", target.requested_store_id);
      if (storeError) {
        return { success: false, error: storeError.message };
      }
    }
  }

  const { error } = await admin
    .from("user")
    .update(
      decision === "approve"
        ? { status: "approved", is_active: true }
        : { status: "rejected", is_active: false },
    )
    .eq("uuid", id);

  if (error) {
    return { success: false, error: error.message };
  }

  const user = await fetchAdminUserById(admin, id);
  if (!user) {
    return { success: false, error: "User not found" };
  }

  return { success: true, data: user };
}
