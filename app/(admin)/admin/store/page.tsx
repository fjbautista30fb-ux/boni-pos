import { requireAdmin } from "@/lib/auth/session";
import { StoreManagementPage } from "@/components/management/store-management-page";
import type { Store } from "@/types/store";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page() {
  await requireAdmin();

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: store } = await supabase.from("store").select();

  return (
    <StoreManagementPage initialStores={(store ?? []) as Store[]} />
  );
}
