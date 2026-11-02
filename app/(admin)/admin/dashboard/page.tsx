import Link from "next/link";

import { PageHeader } from "@/components/management/page-header";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

type StoreRow = { id: number; store_name: string; is_active: boolean };
type UserRow = { uuid: string; name: string | null; role: string; is_active: boolean };

export default async function Page() {
  await requireAdmin();

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  // Platform overview only: counts and account health, never owners' money.
  const [{ data: stores }, { data: users }, { data: links }, { count: productCount }] =
    await Promise.all([
      supabase.from("store").select("id, store_name, is_active").order("store_name"),
      supabase.from("user").select("uuid, name, role, is_active"),
      supabase.from("user_store").select("user_id, store_id"),
      supabase
        .from("product")
        .select("id", { count: "exact", head: true })
        .eq("is_active", true),
    ]);

  const storeRows = (stores ?? []) as StoreRow[];
  const userRows = (users ?? []) as UserRow[];
  const linkRows = (links ?? []) as { user_id: string; store_id: number }[];

  const owners = userRows.filter((user) => user.role === "seller");
  const admins = userRows.filter((user) => user.role === "admin");
  const activeOwners = owners.filter((user) => user.is_active);
  const activeStores = storeRows.filter((store) => store.is_active);

  const storeIdsByOwner = new Map<string, number>();
  const ownerCountByStore = new Map<number, number>();
  const activeOwnerIds = new Set(activeOwners.map((owner) => owner.uuid));
  for (const link of linkRows) {
    storeIdsByOwner.set(link.user_id, (storeIdsByOwner.get(link.user_id) ?? 0) + 1);
    if (activeOwnerIds.has(link.user_id)) {
      ownerCountByStore.set(link.store_id, (ownerCountByStore.get(link.store_id) ?? 0) + 1);
    }
  }

  const ownersWithoutStore = activeOwners.filter(
    (owner) => !storeIdsByOwner.has(owner.uuid),
  );
  const storesWithoutOwner = activeStores.filter(
    (store) => !ownerCountByStore.has(store.id),
  );

  const kpis = [
    {
      label: "Stores",
      value: String(activeStores.length),
      hint: `${storeRows.length - activeStores.length} inactive`,
    },
    {
      label: "Owners",
      value: String(activeOwners.length),
      hint: `${owners.length - activeOwners.length} inactive`,
    },
    { label: "Admins", value: String(admins.filter((a) => a.is_active).length), hint: "active" },
    { label: "Products", value: String(productCount ?? 0), hint: "across all stores" },
  ];

  const attention = [
    {
      title: "Owners with no store",
      description: "These owners can log in but have nothing to work on.",
      href: "/admin/user",
      action: "Open Users",
      items: ownersWithoutStore.map((owner) => owner.name ?? "Unnamed owner"),
    },
    {
      title: "Stores with no owner",
      description: "Active stores that no owner can currently manage.",
      href: "/admin/user",
      action: "Assign owners",
      items: storesWithoutOwner.map((store) => store.store_name),
    },
  ];

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <PageHeader
            title="Dashboard"
            description="Platform overview — stores, owners and account health"
          />

          <div className="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4 dark:*:data-[slot=card]:bg-card">
            {kpis.map((kpi) => (
              <Card key={kpi.label} className="@container/card">
                <CardHeader>
                  <CardDescription>{kpi.label}</CardDescription>
                  <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                    {kpi.value}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">{kpi.hint}</p>
                </CardHeader>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 px-4 lg:px-6 @3xl/main:grid-cols-2">
            {attention.map((card) => (
              <Card key={card.title}>
                <CardHeader className="border-b">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1.5">
                      <CardTitle>{card.title}</CardTitle>
                      <CardDescription>{card.description}</CardDescription>
                    </div>
                    <Link
                      href={card.href}
                      className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                    >
                      {card.action}
                    </Link>
                  </div>
                </CardHeader>
                <CardContent className="pt-(--card-spacing)">
                  {card.items.length === 0 ? (
                    <p className="text-sm text-muted-foreground">All good — nothing to fix.</p>
                  ) : (
                    <ul className="flex flex-col gap-1.5 text-sm">
                      {card.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
