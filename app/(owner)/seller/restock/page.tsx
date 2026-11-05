import { cookies } from "next/headers";

import { RestockView } from "@/components/restock/restock-view";
import { requireSellerStoreId } from "@/lib/auth/session";
import { queryActiveProducts } from "@/lib/queries/products";
import { buildRestockList, summarizeRestock } from "@/lib/restock";
import type { Product } from "@/types/product";
import { createClient } from "@/utils/supabase/server";

export default async function Page() {
  const storeId = await requireSellerStoreId();
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  let products: Product[] = [];
  try {
    products = await queryActiveProducts(supabase, storeId);
  } catch {
    products = [];
  }

  const items = buildRestockList(products);

  return <RestockView items={items} summary={summarizeRestock(items)} />;
}
