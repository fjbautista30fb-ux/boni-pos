import { requireSellerStoreId } from "@/lib/auth/session";
import { queryCustomerListItems } from "@/lib/queries/customers";
import { CustomersPage } from "@/components/customers/customers-page";
import type { CustomerListItem } from "@/types/customer";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page() {
  const storeId = await requireSellerStoreId();
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  let customers: CustomerListItem[] = [];
  try {
    customers = await queryCustomerListItems(supabase, storeId);
  } catch {
    customers = [];
  }

  return <CustomersPage initialCustomers={customers} />;
}
