"use client";

import type { LucideIcon } from "lucide-react";
import {
  CircleDashedIcon,
  LayoutGridIcon,
  PlusIcon,
} from "lucide-react";

import {
  type CategorySelection,
} from "@/components/inventory/category-rail";
import { getCategoryIcon } from "@/lib/category-icons";
import { cn } from "@/lib/utils";
import type { Category } from "@/types/category";

export function CategoryFilterChips({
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
        "-mx-4 overflow-x-auto overscroll-x-contain px-4 pb-0.5",
        className,
      )}
    >
      <div className="flex w-max items-center gap-2">
        <CategoryChip
          label="All"
          icon={LayoutGridIcon}
          pressed={value === "all"}
          onClick={() => onChange("all")}
        />
        {categories.map((category) => {
          const id = String(category.id);
          return (
            <CategoryChip
              key={id}
              label={category.name}
              icon={getCategoryIcon(category.icon)}
              pressed={value === id}
              onClick={() => onChange(id)}
            />
          );
        })}
        <CategoryChip
          label="Other"
          icon={CircleDashedIcon}
          pressed={value === "uncategorized"}
          onClick={() => onChange("uncategorized")}
        />
        {onAdd ? (
          <CategoryChip
            label="Add"
            icon={PlusIcon}
            pressed={false}
            onClick={onAdd}
          />
        ) : null}
      </div>
    </nav>
  );
}

function CategoryChip({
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
        "inline-flex h-8 shrink-0 items-center gap-1.5 border px-3 text-xs font-medium transition-colors",
        pressed
          ? "border-primary bg-primary text-primary-foreground"
          : "border-transparent bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
}
