import { ProductManagementPage } from "@/components/management/product-management-page";
import type { Category } from "@/types/category";
import type { Product } from "@/types/product";
import type { Store } from "@/types/store";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const [{ data: product }, { data: store }, { data: categories }] =
    await Promise.all([
      supabase.from("product").select().eq("is_active", true),
      supabase.from("store").select(),
      supabase
        .from("category")
        .select()
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
    ]);

  return (
    <ProductManagementPage
      initialProducts={(product ?? []) as Product[]}
      initialCategories={(categories ?? []) as Category[]}
      stores={(store ?? []) as Store[]}
    />
  );
}
