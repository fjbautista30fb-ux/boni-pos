/** Cookie holding the seller's currently selected store id. */
export const ACTIVE_STORE_COOKIE = "active_store_id";

/** Picks the cookie's store if the seller still belongs to it, else the first. */
export function resolveActiveStoreId(
  storeIds: (string | number)[],
  cookieValue: string | undefined,
): string | number | null {
  if (storeIds.length === 0) return null;
  return (
    storeIds.find((id) => String(id) === cookieValue) ?? storeIds[0] ?? null
  );
}
