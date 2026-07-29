"use client";

import { useMemo } from "react";

import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getStockStatus } from "@/lib/stock-status";
import type { Product } from "@/types/product";

function formatMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function InventorySummaryCards({ products }: { products: Product[] }) {
  const stats = useMemo(() => {
    let inventoryValue = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    for (const product of products) {
      inventoryValue += Number(product.cost) * Number(product.stock_qty);
      const status = getStockStatus(product.stock_qty, product.threshold);
      if (status === "low_stock") lowStockCount += 1;
      if (status === "out_of_stock") outOfStockCount += 1;
    }

    return {
      activeCount: products.length,
      inventoryValue,
      lowStockCount,
      outOfStockCount,
    };
  }, [products]);

  const cards = [
    { label: "Active products", value: String(stats.activeCount) },
    { label: "Inventory value", value: formatMoney(stats.inventoryValue) },
    { label: "Low stock", value: String(stats.lowStockCount) },
    { label: "Out of stock", value: String(stats.outOfStockCount) },
  ] as const;

  return (
    <div className="grid grid-cols-1 gap-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs @xl/main:grid-cols-2 @5xl/main:grid-cols-4 dark:*:data-[slot=card]:bg-card">
      {cards.map((card) => (
        <Card key={card.label} className="@container/card">
          <CardHeader>
            <CardDescription>{card.label}</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
              {card.value}
            </CardTitle>
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}
