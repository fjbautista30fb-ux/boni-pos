"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import {
  restockFormSchema,
  type RestockFormValues,
} from "@/components/form/restock-form-schema";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { restockProduct } from "@/server/products/restock-product";
import type { Product } from "@/types/product";

function emptyValues(): RestockFormValues {
  return {
    quantity: 1,
    note: "",
    cost: undefined,
  };
}

export function RestockForm({
  product,
  onSuccess,
}: {
  product: Product;
  onSuccess?: (product: Product) => void;
}) {
  const currentQty = Number(product.stock_qty);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RestockFormValues>({
    resolver: zodResolver(restockFormSchema),
    defaultValues: emptyValues(),
  });

  const quantity = watch("quantity");
  const nextQty =
    currentQty +
    (typeof quantity === "number" && Number.isFinite(quantity) && quantity > 0
      ? quantity
      : 0);

  useEffect(() => {
    reset(emptyValues());
  }, [product.id, reset]);

  async function onSubmit(values: RestockFormValues) {
    const result = await restockProduct({
      product_id: product.id,
      quantity: values.quantity,
      note: values.note?.trim() ? values.note.trim() : undefined,
      cost: values.cost,
    });

    if (!result.success) {
      toast.error("Could not restock product", {
        description: result.error,
      });
      return;
    }

    toast.success("Stock updated", {
      description: `${result.data.name}: ${currentQty} → ${result.data.stock_qty}`,
    });
    reset(emptyValues());
    onSuccess?.(result.data);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-6">
      <div className="rounded-md border bg-muted/40 px-3 py-2 text-sm">
        <p className="font-medium">{product.name}</p>
        <p className="mt-1 tabular-nums text-muted-foreground">
          Stock: {currentQty} → {nextQty}
        </p>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="restock_quantity">Quantity to add</Label>
        <Input
          id="restock_quantity"
          type="number"
          step="1"
          min="1"
          aria-invalid={Boolean(errors.quantity)}
          {...register("quantity", { valueAsNumber: true })}
        />
        {errors.quantity ? (
          <p className="text-sm text-destructive">{errors.quantity.message}</p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="restock_cost">Update cost (optional)</Label>
        <Input
          id="restock_cost"
          type="number"
          step="0.01"
          min="0"
          placeholder={String(Number(product.cost))}
          aria-invalid={Boolean(errors.cost)}
          {...register("cost", {
            setValueAs: (value) =>
              value === "" || value === null || value === undefined
                ? undefined
                : Number(value),
          })}
        />
        {errors.cost ? (
          <p className="text-sm text-destructive">{errors.cost.message}</p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="restock_note">Note (optional)</Label>
        <Textarea
          id="restock_note"
          placeholder="e.g. Grocery run Jul 15"
          aria-invalid={Boolean(errors.note)}
          {...register("note")}
        />
        {errors.note ? (
          <p className="text-sm text-destructive">{errors.note.message}</p>
        ) : null}
      </div>

      <DialogFooter>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : "Restock"}
        </Button>
      </DialogFooter>
    </form>
  );
}
