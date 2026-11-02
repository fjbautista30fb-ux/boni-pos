"use server";

import { cookies } from "next/headers";

import { ACTIVE_STORE_COOKIE } from "@/lib/auth/active-store";
import { getSessionProfile } from "@/lib/auth/session";

export async function setActiveStore(input: {
  storeId: string | number;
}): Promise<{ success: true } | { success: false; error: string }> {
  const profile = await getSessionProfile();

  if (!profile || profile.role !== "seller") {
    return { success: false, error: "Seller access required" };
  }

  if (!profile.storeIds.some((id) => String(id) === String(input.storeId))) {
    return { success: false, error: "You do not have access to that store" };
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_STORE_COOKIE, String(input.storeId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return { success: true };
}
