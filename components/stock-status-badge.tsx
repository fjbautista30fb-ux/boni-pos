import { Badge } from "@/components/ui/badge";
import {
  getStockStatus,
  STOCK_STATUS_LABEL,
  type StockStatus,
} from "@/lib/stock-status";
import { cn } from "@/lib/utils";

const STATUS_CLASS: Record<StockStatus, string> = {
  out_of_stock: "text-destructive",
  low_stock: "text-amber-700",
  available: "text-emerald-700",
};

export function StockStatusBadge({
  stockQty,
  threshold,
  status: statusProp,
  className,
}: {
  stockQty?: number;
  threshold?: number | null;
  status?: StockStatus;
  className?: string;
}) {
  const status =
    statusProp ??
    getStockStatus(stockQty ?? 0, threshold);

  return (
    <Badge
      variant="secondary"
      className={cn(
        "rounded-none px-1.5 py-0 text-[10px]",
        STATUS_CLASS[status],
        className,
      )}
    >
      {STOCK_STATUS_LABEL[status]}
    </Badge>
  );
}
