"use client";

import { createElement, useDeferredValue, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { SearchIcon } from "lucide-react";
import { toast } from "sonner";

import {
  categoryFormSchema,
  type CategoryFormValues,
} from "@/components/form/category-form-schema";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  DEFAULT_CATEGORY_ICON,
  getCategoryIcon,
  LUCIDE_ICON_NAMES,
} from "@/lib/category-icons";
import { cn } from "@/lib/utils";
import { createCategory } from "@/server/categories/create-category";
import type { Category } from "@/types/category";
import type { Store } from "@/types/store";

const EMPTY_PREVIEW_LIMIT = 72;
const SEARCH_RESULT_LIMIT = 120;

export function CategoryForm({
  stores,
  lockedStoreId,
  onSuccess,
}: {
  stores: Store[];
  lockedStoreId?: string | number;
  onSuccess?: (category: Category) => void;
}) {
  const isStoreLocked = lockedStoreId !== undefined && lockedStoreId !== "";
  const defaultStoreId = isStoreLocked
    ? lockedStoreId
    : (stores[0]?.id ?? "");

  const storeItems = useMemo(
    () =>
      stores.map((store) => ({
        value: String(store.id),
        label: store.store_name,
      })),
    [stores],
  );

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      name: "",
      description: "",
      icon: DEFAULT_CATEGORY_ICON,
      store_id:
        defaultStoreId === undefined || defaultStoreId === ""
          ? ""
          : String(defaultStoreId),
    },
  });

  async function onSubmit(values: CategoryFormValues) {
    if (!isStoreLocked && stores.length === 0) {
      toast.error("Create a store first before adding categories");
      return;
    }

    const result = await createCategory({
      name: values.name,
      description: values.description,
      icon: values.icon,
      store_id: values.store_id,
    });

    if (!result.success) {
      toast.error("Could not add category", {
        description: result.error,
      });
      return;
    }

    toast.success("Category added", {
      description: result.data.name,
    });
    onSuccess?.(result.data);
  }

  return (
    <form className="grid gap-4" onSubmit={handleSubmit(onSubmit)}>
      <div className="grid gap-2">
        <Label htmlFor="category_name">Name</Label>
        <Input
          id="category_name"
          aria-invalid={Boolean(errors.name)}
          {...register("name")}
        />
        {errors.name ? (
          <p className="text-sm text-destructive">{errors.name.message}</p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label>Icon</Label>
        <Controller
          name="icon"
          control={control}
          render={({ field }) => (
            <LucideIconPicker
              value={field.value}
              onChange={field.onChange}
              invalid={Boolean(errors.icon)}
            />
          )}
        />
        {errors.icon ? (
          <p className="text-sm text-destructive">{errors.icon.message}</p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="category_description">Description (optional)</Label>
        <Textarea
          id="category_description"
          rows={3}
          aria-invalid={Boolean(errors.description)}
          {...register("description")}
        />
        {errors.description ? (
          <p className="text-sm text-destructive">
            {errors.description.message}
          </p>
        ) : null}
      </div>

      {!isStoreLocked ? (
        <div className="grid gap-2">
          <Label htmlFor="category_store_id">Store</Label>
          <Controller
            name="store_id"
            control={control}
            render={({ field }) => (
              <Select
                value={field.value === "" ? null : String(field.value)}
                onValueChange={(value) => {
                  if (value != null) field.onChange(value);
                }}
                items={storeItems}
                modal={false}
              >
                <SelectTrigger
                  id="category_store_id"
                  className="w-full"
                  aria-invalid={Boolean(errors.store_id)}
                >
                  <SelectValue placeholder="Select store" />
                </SelectTrigger>
                <SelectContent>
                  {storeItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {errors.store_id ? (
            <p className="text-sm text-destructive">
              {errors.store_id.message}
            </p>
          ) : null}
        </div>
      ) : null}

      <DialogFooter>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : "Add Category"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function CategoryIcon({
  name,
  ...props
}: { name: string } & React.ComponentProps<"svg">) {
  return createElement(getCategoryIcon(name), props);
}

function LucideIconPicker({
  value,
  onChange,
  invalid,
}: {
  value: string;
  onChange: (next: string) => void;
  invalid?: boolean;
}) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const matches = useMemo(() => {
    if (!deferredQuery) {
      return {
        names: LUCIDE_ICON_NAMES.slice(0, EMPTY_PREVIEW_LIMIT),
        total: LUCIDE_ICON_NAMES.length,
        limited: true,
      };
    }

    const filtered = LUCIDE_ICON_NAMES.filter((name) =>
      name.toLowerCase().includes(deferredQuery),
    );

    return {
      names: filtered.slice(0, SEARCH_RESULT_LIMIT),
      total: filtered.length,
      limited: filtered.length > SEARCH_RESULT_LIMIT,
    };
  }, [deferredQuery]);

  return (
    <div className="grid gap-2">
      <div className="flex items-center gap-2 border bg-muted/30 px-2 py-1.5">
        <CategoryIcon name={value} className="size-4 shrink-0" aria-hidden />
        <span className="truncate text-sm font-medium">{value}</span>
      </div>

      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search Lucide icons..."
          aria-label="Search Lucide icons"
          aria-invalid={invalid}
          className="pl-8"
        />
      </div>

      <div
        role="radiogroup"
        aria-label="Lucide icons"
        className="grid max-h-52 grid-cols-6 gap-1 overflow-y-auto overscroll-contain border p-1.5 sm:grid-cols-8"
      >
        {matches.names.length === 0 ? (
          <p className="col-span-full py-6 text-center text-sm text-muted-foreground">
            No icons match “{query.trim()}”
          </p>
        ) : (
          matches.names.map((name) => {
            const Icon = getCategoryIcon(name);
            const selected = value === name;
            return (
              <button
                key={name}
                type="button"
                role="radio"
                aria-checked={selected}
                title={name}
                onClick={() => onChange(name)}
                className={cn(
                  "flex aspect-square items-center justify-center border transition-colors",
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden />
                <span className="sr-only">{name}</span>
              </button>
            );
          })
        )}
      </div>

      <p className="text-[11px] text-muted-foreground">
        {deferredQuery
          ? matches.limited
            ? `Showing ${matches.names.length} of ${matches.total} matches`
            : `${matches.total} match${matches.total === 1 ? "" : "es"}`
          : `Showing ${matches.names.length} of ${matches.total} icons — type to search all Lucide icons`}
      </p>
    </div>
  );
}
