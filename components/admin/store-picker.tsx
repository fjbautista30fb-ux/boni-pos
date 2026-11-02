"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRightIcon, SearchIcon, StoreIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

export type StorePickerItem = {
  id: string | number;
  name: string;
  isActive: boolean;
  /** e.g. "12 products" */
  meta: string;
};

export function StorePicker({
  items,
  basePath,
}: {
  items: StorePickerItem[];
  basePath: string;
}) {
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items
      .filter((item) => !needle || item.name.toLowerCase().includes(needle))
      .sort(
        (a, b) =>
          Number(b.isActive) - Number(a.isActive) ||
          a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [items, query]);

  return (
    <div className="flex flex-col gap-4 px-4 lg:px-6">
      <div className="relative max-w-md">
        <SearchIcon
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search stores..."
          aria-label="Search stores"
          className="pl-8"
        />
      </div>

      {visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {items.length === 0
            ? "No stores yet. Create one on the Stores page."
            : `No stores match "${query.trim()}".`}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((item) => (
            <li key={item.id}>
              <Link
                href={`${basePath}?store=${item.id}`}
                className="group flex items-center gap-3 border bg-card p-4 transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
              >
                <span className="flex size-10 shrink-0 items-center justify-center bg-muted">
                  <StoreIcon className="size-5 text-muted-foreground" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium">{item.name}</span>
                    {!item.isActive ? (
                      <Badge variant="secondary" className="rounded-none px-1.5 py-0 text-[10px]">
                        Inactive
                      </Badge>
                    ) : null}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {item.meta}
                  </span>
                </span>
                <ChevronRightIcon
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
