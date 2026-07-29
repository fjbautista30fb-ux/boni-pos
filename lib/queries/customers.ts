import {
  countOpenSales,
  deriveSaleStatus,
  saleRemaining,
  sumCustomerUtang,
} from "@/lib/customers/utang";
import type {
  Customer,
  CustomerListItem,
  CustomerPayment,
  CustomerSaleSummary,
} from "@/types/customer";

export const CUSTOMER_SELECT =
  "id, store_id, name, phone, note, created_at";

export const CUSTOMER_PAYMENT_SELECT =
  "id, customer_id, store_id, amount, created_at";

export const CUSTOMER_SALE_SELECT =
  "id, store_id, customer_id, total_amount, amount_paid, payment_mode, payment_status, created_at";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function queryCustomers(
  supabase: any,
  storeId: string | number,
): Promise<Customer[]> {
  const { data, error } = await supabase
    .from("customer")
    .select(CUSTOMER_SELECT)
    .eq("store_id", storeId)
    .order("name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as Customer[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function queryCustomerById(
  supabase: any,
  storeId: string | number,
  customerId: string | number,
): Promise<Customer | null> {
  const { data, error } = await supabase
    .from("customer")
    .select(CUSTOMER_SELECT)
    .eq("store_id", storeId)
    .eq("id", customerId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return (data as Customer | null) ?? null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function queryCustomerSales(
  supabase: any,
  storeId: string | number,
  customerId: string | number,
): Promise<CustomerSaleSummary[]> {
  const { data, error } = await supabase
    .from("transaction")
    .select(CUSTOMER_SALE_SELECT)
    .eq("store_id", storeId)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as Omit<CustomerSaleSummary, "remaining" | "status">[]).map(
    (sale) => {
      const remaining = saleRemaining(sale.total_amount, sale.amount_paid);
      return {
        ...sale,
        remaining,
        status: deriveSaleStatus(sale.total_amount, sale.amount_paid),
      };
    },
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function queryCustomerPayments(
  supabase: any,
  storeId: string | number,
  customerId: string | number,
): Promise<CustomerPayment[]> {
  const { data, error } = await supabase
    .from("payments")
    .select(CUSTOMER_PAYMENT_SELECT)
    .eq("store_id", storeId)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  const payments = (data ?? []) as Omit<CustomerPayment, "can_undo">[];

  if (payments.length === 0) {
    return [];
  }

  const paymentIds = payments.map((payment) => payment.id);

  const { data: allocations, error: allocationsError } = await supabase
    .from("payment_allocation")
    .select("payment_id")
    .eq("store_id", storeId)
    .in("payment_id", paymentIds);

  if (allocationsError) {
    // Table may not exist yet before migration; treat as no undo support.
    return payments.map((payment) => ({ ...payment, can_undo: false }));
  }

  const undoableIds = new Set(
    (allocations ?? []).map((row: { payment_id: string | number }) =>
      String(row.payment_id),
    ),
  );

  return payments.map((payment) => ({
    ...payment,
    can_undo: undoableIds.has(String(payment.id)),
  }));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function queryCustomerListItems(
  supabase: any,
  storeId: string | number,
): Promise<CustomerListItem[]> {
  const customers = await queryCustomers(supabase, storeId);

  if (customers.length === 0) {
    return [];
  }

  const customerIds = customers.map((customer) => customer.id);

  const { data, error } = await supabase
    .from("transaction")
    .select("customer_id, total_amount, amount_paid")
    .eq("store_id", storeId)
    .in("customer_id", customerIds);

  if (error) {
    throw new Error(error.message);
  }

  const salesByCustomer = new Map<
    string,
    { total_amount: number; amount_paid: number }[]
  >();

  for (const row of data ?? []) {
    if (row.customer_id == null) continue;
    const key = String(row.customer_id);
    const list = salesByCustomer.get(key) ?? [];
    list.push({
      total_amount: Number(row.total_amount),
      amount_paid: Number(row.amount_paid),
    });
    salesByCustomer.set(key, list);
  }

  return customers.map((customer) => {
    const sales = salesByCustomer.get(String(customer.id)) ?? [];
    return {
      ...customer,
      total_utang: sumCustomerUtang(sales),
      open_sale_count: countOpenSales(sales),
    };
  });
}
