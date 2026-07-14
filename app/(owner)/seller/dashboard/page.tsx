import { SellerCatalogQr } from "@/components/catalog/seller-catalog-qr";
import { requireSellerStoreId } from "@/lib/auth/session";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page() {
  const storeId = await requireSellerStoreId();
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: store } = await supabase
    .from("store")
    .select("id, store_name")
    .eq("id", storeId)
    .maybeSingle();

  const storeName =
    (store as { store_name?: string } | null)?.store_name ?? "Your store";

  return <SellerCatalogQr storeId={storeId} storeName={storeName} />;
}
