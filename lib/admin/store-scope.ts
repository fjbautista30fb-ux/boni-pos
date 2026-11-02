import type { Store } from "@/types/store";
import type { createClient } from "@/utils/supabase/server";

type Supabase = ReturnType<typeof createClient>;

/**
 * Admin inventory pages are two-level: pick a store, then see its inventory.
 * `store` is the selected store, or null when the picker should be shown.
 */
export async function resolveStoreScope(
  supabase: Supabase,
  searchParams: Record<string, string | string[] | undefined>,
): Promise<{ stores: Store[]; store: Store | null }> {
  const { data } = await supabase
    .from("store")
    .select("id, store_name, is_active")
    .order("store_name", { ascending: true });

  const stores = (data ?? []) as Store[];
  const raw = Array.isArray(searchParams.store)
    ? searchParams.store[0]
    : searchParams.store;
  const store =
    raw && /^\d+$/.test(raw)
      ? (stores.find((item) => String(item.id) === raw) ?? null)
      : null;

  return { stores, store };
}

/** Row counts per store for the picker cards. */
export async function countByStore(
  supabase: Supabase,
  table: "product" | "stock_in" | "stock_adjustment",
  stores: Store[],
): Promise<Map<string, number>> {
  const entries = await Promise.all(
    stores.map(async (store) => {
      let query = supabase
        .from(table)
        .select("id", { count: "exact", head: true })
        .eq("store_id", store.id);
      if (table === "product") query = query.eq("is_active", true);
      const { count } = await query;
      return [String(store.id), count ?? 0] as const;
    }),
  );
  return new Map(entries);
}
