import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { CashTransactionDirection } from "@/types/cash-transaction";

export function CashDirectionBadge({
  direction,
}: {
  direction: CashTransactionDirection;
}) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        "rounded-none px-1.5 py-0 text-[10px]",
        direction === "IN" ? "text-emerald-700" : "text-destructive",
      )}
    >
      {direction}
    </Badge>
  );
}
