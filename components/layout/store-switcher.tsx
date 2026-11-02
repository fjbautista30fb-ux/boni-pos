"use client";

import { useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import { StoreIcon } from "lucide-react";
import { toast } from "sonner";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { setActiveStore } from "@/server/stores/set-active-store";
import type { Store } from "@/types/store";

export function StoreSwitcher({
  stores,
  activeStoreId,
}: {
  stores: Store[];
  activeStoreId: string | number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const items = useMemo(
    () =>
      stores.map((store) => ({
        value: String(store.id),
        label: store.store_name,
      })),
    [stores],
  );

  if (stores.length <= 1) {
    const only = stores[0];
    return only ? (
      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <StoreIcon className="size-4" />
        <span className="max-w-40 truncate">{only.store_name}</span>
      </span>
    ) : null;
  }

  function handleChange(value: string | null) {
    if (value == null || value === String(activeStoreId)) return;

    startTransition(async () => {
      const result = await setActiveStore({ storeId: value });
      if (!result.success) {
        toast.error("Could not switch store", { description: result.error });
        return;
      }
      router.refresh();
    });
  }

  return (
    <Select
      value={String(activeStoreId)}
      onValueChange={handleChange}
      items={items}
      modal={false}
    >
      <SelectTrigger
        size="sm"
        className="w-44 max-w-[50vw]"
        aria-label="Active store"
        disabled={pending}
      >
        <StoreIcon data-icon="inline-start" />
        <SelectValue placeholder="Select store" />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="end">
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
