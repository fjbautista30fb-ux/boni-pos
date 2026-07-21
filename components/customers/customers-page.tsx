"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SearchIcon } from "lucide-react";

import { CustomerForm } from "@/components/form/customer-form";
import { ManagementModal } from "@/components/management/management-modal";
import { PageHeader } from "@/components/management/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { Customer, CustomerListItem } from "@/types/customer";

function formatMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function CustomersPage({
  initialCustomers,
}: {
  initialCustomers: CustomerListItem[];
}) {
  const router = useRouter();
  const [customers, setCustomers] = useState(initialCustomers);
  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(false);

  const query = search.trim().toLowerCase();

  const filtered = useMemo(() => {
    if (!query) return customers;
    return customers.filter((customer) => {
      const haystack = [customer.name, customer.phone ?? "", customer.note ?? ""]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [customers, query]);

  function handleCustomerCreated(customer: Customer) {
    setCustomers((current) => {
      const next: CustomerListItem = {
        ...customer,
        total_utang: 0,
        open_sale_count: 0,
      };
      return [...current, next].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
    });
    setAddOpen(false);
    router.push(`/seller/customers/${customer.id}`);
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <PageHeader
            title="Customers"
            description="Track utang balances and collect repayments"
            buttonText="Add Customer"
            onAction={() => setAddOpen(true)}
          />

          <div className="px-4 lg:px-6">
            <div className="relative max-w-md">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name or phone..."
                aria-label="Search customers"
                className="pl-6"
              />
            </div>
          </div>

          <div className="px-4 lg:px-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden sm:table-cell">Phone</TableHead>
                  <TableHead className="text-right">Utang</TableHead>
                  <TableHead className="hidden text-right md:table-cell">
                    Open sales
                  </TableHead>
                  <TableHead className="w-28 text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="h-24 text-center text-muted-foreground"
                    >
                      {customers.length === 0
                        ? "No customers yet."
                        : "No customers match your search."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((customer) => (
                    <TableRow key={customer.id}>
                      <TableCell>
                        <div className="min-w-0">
                          <p className="font-medium">{customer.name}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground sm:hidden">
                            {customer.phone || "No phone"}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground sm:table-cell">
                        {customer.phone || "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {customer.total_utang > 0 ? (
                          <span className="font-medium">
                            {formatMoney(customer.total_utang)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">0.00</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden text-right md:table-cell">
                        {customer.open_sale_count > 0 ? (
                          <Badge variant="secondary">
                            {customer.open_sale_count}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">0</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Link
                          href={`/seller/customers/${customer.id}`}
                          className={cn(
                            buttonVariants({ variant: "outline", size: "xs" }),
                          )}
                        >
                          View
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      <ManagementModal
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Add Customer"
        description="Create a customer to track their utang."
      >
        <CustomerForm onSuccess={handleCustomerCreated} />
      </ManagementModal>
    </div>
  );
}
