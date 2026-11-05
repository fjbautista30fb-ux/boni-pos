import Link from "next/link";
import { PackagePlusIcon } from "lucide-react";

import { PageHeader } from "@/components/management/page-header";
import { StockStatusBadge } from "@/components/stock-status-badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { RestockItem, RestockSummary } from "@/lib/restock";
import { cn } from "@/lib/utils";

function formatMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function RestockView({
  items,
  summary,
}: {
  items: RestockItem[];
  summary: RestockSummary;
}) {
  const cards = [
    { label: "Out of stock", value: String(summary.outOfStock) },
    { label: "Low stock", value: String(summary.lowStock) },
    {
      label: "Est. cost to refill",
      value: formatMoney(summary.estimatedCost),
      hint: "Short-by × last unit cost",
    },
  ];

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <PageHeader
            title="Restock List"
            description="Products that are out of stock or at or below their threshold"
            action={
              <Link
                href="/seller/stock-in"
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "w-full sm:w-auto",
                )}
              >
                <PackagePlusIcon data-icon="inline-start" />
                Stock In
              </Link>
            }
          />

          <div className="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-3 dark:*:data-[slot=card]:bg-card">
            {cards.map((card) => (
              <Card key={card.label} className="@container/card">
                <CardHeader>
                  <CardDescription>{card.label}</CardDescription>
                  <CardTitle className="text-2xl font-semibold tabular-nums">
                    {card.value}
                  </CardTitle>
                  {"hint" in card && card.hint ? (
                    <p className="text-xs text-muted-foreground">{card.hint}</p>
                  ) : null}
                </CardHeader>
              </Card>
            ))}
          </div>

          <div className="px-4 lg:px-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">
                    Threshold
                  </TableHead>
                  <TableHead className="text-right">Short by</TableHead>
                  <TableHead className="hidden text-right md:table-cell">
                    Last cost
                  </TableHead>
                  <TableHead className="hidden text-right md:table-cell">
                    Est. cost
                  </TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="h-24 text-center text-muted-foreground"
                    >
                      Nothing to restock. All stock levels look fine.
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <p className="font-medium">{item.name}</p>
                        {item.sku ? (
                          <p className="text-xs text-muted-foreground">
                            {item.sku}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {item.stock_qty}
                      </TableCell>
                      <TableCell className="hidden text-right tabular-nums sm:table-cell">
                        {item.threshold ?? "—"}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {item.shortBy > 0 ? item.shortBy : "—"}
                      </TableCell>
                      <TableCell className="hidden text-right tabular-nums md:table-cell">
                        {formatMoney(item.cost)}
                      </TableCell>
                      <TableCell className="hidden text-right tabular-nums md:table-cell">
                        {item.estimatedCost > 0
                          ? formatMoney(item.estimatedCost)
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <StockStatusBadge status={item.status} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </div>
  );
}
