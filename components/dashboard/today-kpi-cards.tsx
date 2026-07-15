import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function formatMoney(value: number) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function TodayKpiCards({
  todaySales,
  todayProfit,
  todayCount,
  todayCashCollected,
}: {
  todaySales: number;
  todayProfit: number;
  todayCount: number;
  todayCashCollected: number;
}) {
  const cards = [
    { label: "Sales today", value: formatMoney(todaySales) },
    { label: "Profit (tubo)", value: formatMoney(todayProfit) },
    { label: "Transactions", value: String(todayCount) },
    { label: "Cash collected", value: formatMoney(todayCashCollected) },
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
