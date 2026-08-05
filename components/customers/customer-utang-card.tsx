import { formatCustomerMoney } from "@/lib/customers/customer-display";

export function CustomerUtangCard({ totalUtang }: { totalUtang: number }) {
  return (
    <div className="px-4 lg:px-6">
      <div className="rounded-md border bg-muted/40 px-4 py-3">
        <p className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
          Total utang
        </p>
        <p className="mt-1 text-3xl font-semibold tabular-nums">
          {formatCustomerMoney(totalUtang)}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {totalUtang <= 0
            ? "No outstanding balance."
            : "Payments apply to the oldest unpaid sales first."}
        </p>
      </div>
    </div>
  );
}
