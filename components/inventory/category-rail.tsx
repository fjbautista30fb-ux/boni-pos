"use client";

import type { LucideIcon } from "lucide-react";
import {
  CircleDashedIcon,
  LayoutGridIcon,
  PlusIcon,
} from "lucide-react";

import { getCategoryIcon } from "@/lib/category-icons";
import { cn } from "@/lib/utils";
import type { Category } from "@/types/category";

export type CategorySelection = "all" | "uncategorized" | string;

export function CategoryRail({
  categories,
  value,
  onChange,
  onAdd,
  className,
}: {
  categories: Category[];
  value: CategorySelection;
  onChange: (next: CategorySelection) => void;
  onAdd?: () => void;
  className?: string;
}) {
  return (
    <nav
      aria-label="Product categories"
      className={cn(
        "sticky top-4 flex h-[calc(100dvh-10rem)] w-14 shrink-0 flex-col border-r border-border/60",
        className,
      )}
    >
      <div className="flex min-h-0 flex-1 flex-col items-center gap-1.5 overflow-y-auto overscroll-contain py-0.5">
        <CategoryTab
          label="All"
          icon={LayoutGridIcon}
          pressed={value === "all"}
          onClick={() => onChange("all")}
        />
        {categories.map((category) => {
          const id = String(category.id);
          return (
            <CategoryTab
              key={id}
              label={category.name}
              icon={getCategoryIcon(category.icon)}
              pressed={value === id}
              onClick={() => onChange(id)}
            />
          );
        })}
        <CategoryTab
          label="Other"
          icon={CircleDashedIcon}
          pressed={value === "uncategorized"}
          onClick={() => onChange("uncategorized")}
        />
      </div>

      {onAdd ? (
        <div className="shrink-0 border-t border-border/60 pt-1.5">
          <CategoryTab
            label="Add"
            icon={PlusIcon}
            pressed={false}
            onClick={onAdd}
          />
        </div>
      ) : null}
    </nav>
  );
}

function CategoryTab({
  label,
  icon: Icon,
  pressed,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "flex h-auto min-h-12 w-12 shrink-0 flex-col items-center justify-center gap-0.5 border px-0.5 py-1 transition-colors",
        pressed
          ? "border-primary bg-primary text-primary-foreground"
          : "border-transparent bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="w-full text-center text-[9px] leading-tight font-medium wrap-break-word whitespace-normal">
        {label}
      </span>
    </button>
  );
}
