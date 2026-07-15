import {
  Card,
  CardContent,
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
        <CardDescription>Receivables</CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
          {formatMoney(receivables)}
        </CardTitle>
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
