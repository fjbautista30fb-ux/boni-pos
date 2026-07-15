"use server";

import { cookies } from "next/headers";

import { getSessionProfile } from "@/lib/auth/session";
import { queryStockMovements } from "@/lib/queries/stock-movements";
import type { StockMovementListItem } from "@/types/stock-movement";
import { createClient } from "@/utils/supabase/server";

export type FetchStockMovementsResult =
  | { success: true; data: StockMovementListItem[] }
  | { success: false; error: string };

export async function fetchStockMovements(): Promise<FetchStockMovementsResult> {
  const profile = await getSessionProfile();
  if (!profile) {
    return { success: false, error: "Not authenticated" };
  }

  if (profile.role !== "admin" && profile.role !== "seller") {
    return { success: false, error: "Unauthorized" };
  }

  if (
    profile.role === "seller" &&
    (profile.storeId === null || profile.storeId === "")
  ) {
    return { success: false, error: "No store assigned to this account" };
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  try {
    const data = await queryStockMovements(
      supabase,
      profile.role === "seller" ? profile.storeId : null,
    );
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Could not load history",
    };
  }
}
