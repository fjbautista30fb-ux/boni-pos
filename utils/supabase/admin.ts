import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client. Bypasses RLS: import ONLY from server actions / server
 * components, and only after requireAdmin() / getAdminContext() has passed.
 * The key lives in .env.local (never NEXT_PUBLIC_, never committed).
 */
export function createAdminClient() {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
