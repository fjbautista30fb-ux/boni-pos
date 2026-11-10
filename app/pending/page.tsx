import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { dashboardPathForRole } from "@/lib/auth/redirect";
import { createClient } from "@/utils/supabase/server";

import { SignOutButton } from "./sign-out-button";

export default async function PendingPage() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("user")
    .select("role, is_active, status, name")
    .eq("uuid", user.id)
    .single();

  if (!profile) redirect("/login");

  if (profile.status === "approved" && profile.is_active) {
    redirect(dashboardPathForRole(profile.role) ?? "/login");
  }

  const rejected = profile.status === "rejected";

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-3xl font-bold tracking-tight">
        {rejected ? "Request not approved" : "Waiting for approval"}
      </h1>
      <p className="max-w-md text-muted-foreground">
        {rejected
          ? "An admin did not approve this account. Contact the store owner if you think this is a mistake."
          : `Thanks${profile.name ? `, ${profile.name}` : ""}. Your seller account is waiting for an admin to approve it. You can sign in again once that is done.`}
      </p>
      <SignOutButton />
    </main>
  );
}
