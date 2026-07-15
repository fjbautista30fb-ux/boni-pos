import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { TopProductItem } from "@/lib/dashboard/seller-metrics";
import { cn } from "@/lib/utils";

export function TopProductsCard({ products }: { products: TopProductItem[] }) {
  return (
    <Card>
      <CardHeader className="border-b">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1.5">
            <CardTitle>Top products today</CardTitle>
            <CardDescription>
              Best sellers by quantity sold today.
            </CardDescription>
          </div>
          <Link
            href="/seller/pos"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            POS
          </Link>
        </div>
      </CardHeader>
      <CardContent className="pt-(--card-spacing)">
        {products.length === 0 ? (
          <p className="text-sm text-muted-foreground">No sales today.</p>
        ) : (
          <ul className="divide-y divide-border">
            {products.map((product, index) => (
              <li
                key={product.key}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{product.name}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    Rank #{index + 1}
                  </p>
                </div>
                <Badge
                  variant="secondary"
                  className="rounded-none px-1.5 py-0 text-[10px] tabular-nums"
                >
                  Qty {product.quantity}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
