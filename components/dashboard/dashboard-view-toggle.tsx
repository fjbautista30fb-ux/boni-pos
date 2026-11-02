import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function DashboardViewToggle({
  view,
  storeName,
}: {
  view: "store" | "all";
  storeName: string;
}) {
  return (
    <div className="flex w-full gap-1 sm:w-auto" role="tablist" aria-label="Dashboard view">
      <Link
        href="/seller/dashboard"
        role="tab"
        aria-selected={view === "store"}
        className={cn(
          buttonVariants({
            variant: view === "store" ? "default" : "outline",
            size: "sm",
          }),
          "min-w-0 flex-1 sm:flex-none",
        )}
      >
        <span className="truncate">{storeName}</span>
      </Link>
      <Link
        href="/seller/dashboard?view=all"
        role="tab"
        aria-selected={view === "all"}
        className={cn(
          buttonVariants({
            variant: view === "all" ? "default" : "outline",
            size: "sm",
          }),
          "flex-1 sm:flex-none",
        )}
      >
        All stores
      </Link>
    </div>
  );
}
