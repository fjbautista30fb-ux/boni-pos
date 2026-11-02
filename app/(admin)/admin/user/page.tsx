import { UserManagementPage } from "@/components/management/user-management-page";
import { requireAdmin } from "@/lib/auth/session";
import { fetchAdminUsers } from "@/lib/queries/admin-users";
import type { Store } from "@/types/store";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page() {
  const profile = await requireAdmin();

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const [users, { data: store }] = await Promise.all([
    fetchAdminUsers(),
    supabase.from("store").select().order("store_name", { ascending: true }),
  ]);

  return (
    <UserManagementPage
      initialUsers={users}
      stores={(store ?? []) as Store[]}
      currentUserId={profile.uuid}
    />
  );
}
