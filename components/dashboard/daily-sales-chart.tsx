"use client";

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { DailySalesPoint } from "@/lib/dashboard/seller-metrics";

const chartConfig = {
  sales: {
    label: "Sales",
    color: "var(--chart-1)",
  },
  kita: {
    label: "Kita",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

export function DailySalesChart({
  data,
  description = "Last 7 days — hover a day to see sales and kita.",
  emptyMessage = "No sales in the last 7 days.",
}: {
  data: DailySalesPoint[];
  description?: string;
  emptyMessage?: string;
}) {
  const hasSales = data.some((point) => point.sales > 0);

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>Daily sales</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="pt-(--card-spacing)">
        {hasSales ? (
          <ChartContainer
            config={chartConfig}
            className="aspect-auto h-[240px] w-full"
          >
            <AreaChart
              accessibilityLayer
              data={data}
              margin={{ left: 4, right: 4 }}
            >
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                interval={data.length > 10 ? "preserveStartEnd" : 0}
                tickFormatter={(value: string) => value.split(",")[0] ?? value}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={48}
                tickFormatter={(value: number) =>
                  value >= 1000
                    ? `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k`
                    : String(value)
                }
              />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    indicator="line"
                    labelFormatter={(_, payload) => {
                      const point = payload?.[0]?.payload as
                        | DailySalesPoint
                        | undefined;
                      return point?.label ?? "";
                    }}
                  />
                }
              />
              <ChartLegend content={<ChartLegendContent />} />
              <Area
                dataKey="sales"
                type="monotone"
                fill="var(--color-sales)"
                fillOpacity={0.25}
                stroke="var(--color-sales)"
                strokeWidth={2}
              />
              <Area
                dataKey="kita"
                type="monotone"
                fill="var(--color-kita)"
                fillOpacity={0.25}
                stroke="var(--color-kita)"
                strokeWidth={2}
              />
            </AreaChart>
          </ChartContainer>
        ) : (
          <p className="text-sm text-muted-foreground">{emptyMessage}</p>
        )}
      </CardContent>
    </Card>
  );
}
