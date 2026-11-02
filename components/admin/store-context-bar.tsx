import Link from "next/link";
import { ArrowLeftIcon, StoreIcon } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** "← All stores" link plus the name of the store being viewed. */
export function StoreContextBar({
  storeName,
  backHref,
}: {
  storeName: string;
  backHref: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 px-4 pt-4 md:pt-6 lg:px-6">
      <Link
        href={backHref}
        className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
      >
        <ArrowLeftIcon data-icon="inline-start" />
        All stores
      </Link>
      <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium">
        <StoreIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="truncate">{storeName}</span>
      </span>
    </div>
  );
}
