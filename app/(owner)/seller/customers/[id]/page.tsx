import { notFound } from "next/navigation";

import { CustomerProfilePage } from "@/components/customers/customer-profile-page";
import { requireSellerStoreId } from "@/lib/auth/session";
import {
  queryCustomerById,
  queryCustomerPayments,
  queryCustomerSales,
} from "@/lib/queries/customers";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const storeId = await requireSellerStoreId();
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const customer = await queryCustomerById(supabase, storeId, id).catch(
    () => null,
  );

  if (!customer) {
    notFound();
  }

  const [sales, payments] = await Promise.all([
    queryCustomerSales(supabase, storeId, id).catch(() => []),
    queryCustomerPayments(supabase, storeId, id).catch(() => []),
  ]);

  return (
    <CustomerProfilePage
      customer={customer}
      sales={sales}
      payments={payments}
    />
  );
}
