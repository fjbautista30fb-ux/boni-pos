import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

function formatMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function ReceivablesCard({
  receivables,
  receivablesCount,
}: {
  receivables: number;
  receivablesCount: number;
}) {
  return (
    <Card className="@container/card">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1.5">
            <CardDescription>Receivables</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
              {formatMoney(receivables)}
            </CardTitle>
          </div>
          <Link
            href="/seller/customers"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Customers
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          {receivablesCount === 0
            ? "No unpaid or partial sales."
            : `${receivablesCount} unpaid or partial ${receivablesCount === 1 ? "sale" : "sales"} outstanding.`}
        </p>
      </CardContent>
    </Card>
  );
}
