import Link from "next/link";

import { StockStatusBadge } from "@/components/stock-status-badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { StockAlertItem } from "@/lib/dashboard/seller-metrics";
import { cn } from "@/lib/utils";

const LIST_CAP = 8;

export function StockAlertsCard({ alerts }: { alerts: StockAlertItem[] }) {
  const visible = alerts.slice(0, LIST_CAP);
  const remaining = alerts.length - visible.length;

  return (
    <Card>
      <CardHeader className="border-b">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1.5">
            <CardTitle>Stock alerts</CardTitle>
            <CardDescription>
              Out of stock and low stock items that need attention.
            </CardDescription>
          </div>
          <Link
            href="/seller/restock"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Restock list
          </Link>
        </div>
      </CardHeader>
      <CardContent className="pt-(--card-spacing)">
        {alerts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            All stock levels look fine.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {visible.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    Qty {item.stock_qty}
                    {item.threshold != null ? ` · threshold ${item.threshold}` : ""}
                  </p>
                </div>
                <StockStatusBadge status={item.status} />
              </li>
            ))}
          </ul>
        )}
        {remaining > 0 ? (
          <p className="mt-3 text-xs text-muted-foreground">
            +{remaining} more —{" "}
            <Link href="/seller/restock" className="underline">
              see the restock list
            </Link>
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
