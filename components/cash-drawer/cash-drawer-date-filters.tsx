import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CashDrawerDateFilters({
  dateFrom,
  dateTo,
  onDateFromChange,
  onDateToChange,
  summary,
}: {
  dateFrom: string;
  dateTo: string;
  onDateFromChange: (value: string) => void;
  onDateToChange: (value: string) => void;
  summary: string;
}) {
  return (
    <div className="flex flex-col gap-3 px-4 lg:px-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid min-w-40 flex-1 gap-1.5 sm:max-w-48">
          <Label htmlFor="cash-drawer-from" className="text-xs">
            Date from
          </Label>
          <Input
            id="cash-drawer-from"
            type="date"
            value={dateFrom}
            max={dateTo || undefined}
            onChange={(event) => onDateFromChange(event.target.value)}
          />
        </div>
        <div className="grid min-w-40 flex-1 gap-1.5 sm:max-w-48">
          <Label htmlFor="cash-drawer-to" className="text-xs">
            Date to
          </Label>
          <Input
            id="cash-drawer-to"
            type="date"
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(event) => onDateToChange(event.target.value)}
          />
        </div>
      </div>

      <p className="text-sm text-muted-foreground">{summary}</p>
    </div>
  );
}
