"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SearchIcon } from "lucide-react";

import { CustomerForm } from "@/components/form/customer-form";
import { ManagementModal } from "@/components/management/management-modal";
import { PageHeader } from "@/components/management/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

/** A debt this many days old (or older) is flagged as overdue. */
const OVERDUE_DAYS = 30;

type UtangFilter = "all" | "owing" | "overdue";
type UtangSort = "name" | "amount" | "oldest";

const FILTERS: { key: UtangFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "owing", label: "With utang" },
  { key: "overdue", label: `${OVERDUE_DAYS}+ days` },
];

const SORTS: { key: UtangSort; label: string }[] = [
  { key: "name", label: "Name" },
  { key: "amount", label: "Highest utang" },
  { key: "oldest", label: "Oldest debt" },
];

function formatAge(days: number | null) {
  if (days === null) return "—";
  if (days === 0) return "Today";
  return days === 1 ? "1 day" : `${days} days`;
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

  const [filter, setFilter] = useState<UtangFilter>("all");
  const [sort, setSort] = useState<UtangSort>("name");

  const query = search.trim().toLowerCase();

  const summary = useMemo(() => {
    const owing = customers.filter((customer) => customer.total_utang > 0);
    return {
      totalUtang: owing.reduce((sum, customer) => sum + customer.total_utang, 0),
      owingCount: owing.length,
      overdueCount: owing.filter(
        (customer) => (customer.oldest_open_days ?? 0) >= OVERDUE_DAYS,
      ).length,
    };
  }, [customers]);

  const filtered = useMemo(() => {
    const matches = customers.filter((customer) => {
      if (filter === "owing" && customer.total_utang <= 0) return false;
      if (
        filter === "overdue" &&
        (customer.oldest_open_days ?? 0) < OVERDUE_DAYS
      ) {
        return false;
      }
      if (!query) return true;
      const haystack = [customer.name, customer.phone ?? "", customer.note ?? ""]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });

    return [...matches].sort((a, b) => {
      if (sort === "amount") {
        return (
          b.total_utang - a.total_utang ||
          a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
        );
      }
      if (sort === "oldest") {
        return (
          (b.oldest_open_days ?? -1) - (a.oldest_open_days ?? -1) ||
          a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
        );
      }
      return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    });
  }, [customers, filter, sort, query]);

  function handleCustomerCreated(customer: Customer) {
    setCustomers((current) => {
      const next: CustomerListItem = {
        ...customer,
        total_utang: 0,
        open_sale_count: 0,
        oldest_open_days: null,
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

          <div className="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-3 dark:*:data-[slot=card]:bg-card">
            {[
              { label: "Total utang", value: formatMoney(summary.totalUtang) },
              { label: "Customers with utang", value: String(summary.owingCount) },
              {
                label: `Overdue (${OVERDUE_DAYS}+ days)`,
                value: String(summary.overdueCount),
                alert: summary.overdueCount > 0,
              },
            ].map((card) => (
              <Card key={card.label} className="@container/card">
                <CardHeader>
                  <CardDescription>{card.label}</CardDescription>
                  <CardTitle
                    className={cn(
                      "text-2xl font-semibold tabular-nums",
                      card.alert && "text-destructive",
                    )}
                  >
                    {card.value}
                  </CardTitle>
                </CardHeader>
              </Card>
            ))}
          </div>

          <div className="flex flex-col gap-3 px-4 lg:px-6">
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
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter">
                {FILTERS.map((item) => (
                  <Button
                    key={item.key}
                    type="button"
                    size="sm"
                    variant={filter === item.key ? "default" : "outline"}
                    aria-pressed={filter === item.key}
                    onClick={() => setFilter(item.key)}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Sort by">
                <span className="text-sm text-muted-foreground">Sort</span>
                {SORTS.map((item) => (
                  <Button
                    key={item.key}
                    type="button"
                    size="sm"
                    variant={sort === item.key ? "default" : "outline"}
                    aria-pressed={sort === item.key}
                    onClick={() => setSort(item.key)}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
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
                  <TableHead className="hidden text-right md:table-cell">
                    Oldest debt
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
                      colSpan={6}
                      className="h-24 text-center text-muted-foreground"
                    >
                      {customers.length === 0
                        ? "No customers yet."
                        : "No customers match your search or filter."}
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
                      <TableCell
                        className={cn(
                          "hidden text-right tabular-nums md:table-cell",
                          (customer.oldest_open_days ?? 0) >= OVERDUE_DAYS
                            ? "font-medium text-destructive"
                            : "text-muted-foreground",
                        )}
                      >
                        {formatAge(customer.oldest_open_days)}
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
