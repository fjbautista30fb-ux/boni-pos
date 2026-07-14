"use client";

import { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import {
  productFormSchema,
  type ProductFormValues,
} from "@/components/form/product-form-schema";
import { ConfirmDialog } from "@/components/management/confirm-dialog";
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
import { createProduct } from "@/server/products/create-product";
import { updateProduct } from "@/server/products/update-product";
import type { Product } from "@/types/product";
import type { Store } from "@/types/store";

function emptyValues(storeId?: string | number): ProductFormValues {
  return {
    sku: "",
    name: "",
    description: "",
    cost: 0,
    price: 0,
    stock_qty: 0,
    threshold: undefined,
    store_id: storeId === undefined || storeId === "" ? "" : String(storeId),
  };
}

function productToValues(product: Product): ProductFormValues {
  return {
    sku: product.sku ?? "",
    name: product.name,
    description: product.description ?? "",
    cost: Number(product.cost),
    price: Number(product.price),
    stock_qty: Number(product.stock_qty),
    threshold:
      product.threshold === null || product.threshold === undefined
        ? undefined
        : Number(product.threshold),
    store_id: String(product.store_id),
  };
}

export function ProductForm({
  product,
  stores,
  lockedStoreId,
  onSuccess,
}: {
  product?: Product | null;
  stores: Store[];
  lockedStoreId?: string | number;
  onSuccess?: (product: Product) => void;
}) {
  const isEditing = Boolean(product);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingValues, setPendingValues] = useState<ProductFormValues | null>(
    null,
  );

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
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: product
      ? productToValues(product)
      : emptyValues(defaultStoreId),
  });

  useEffect(() => {
    reset(
      product ? productToValues(product) : emptyValues(defaultStoreId),
    );
  }, [product, defaultStoreId, reset]);

  async function onSubmit(values: ProductFormValues) {
    const payload: ProductFormValues = isStoreLocked
      ? { ...values, store_id: String(lockedStoreId) }
      : values;

    if (isEditing && product) {
      setPendingValues(payload);
      setConfirmOpen(true);
      return;
    }

    await createProductSubmit(payload);
  }

  async function createProductSubmit(values: ProductFormValues) {
    const result = await createProduct(values);

    if (!result.success) {
      toast.error("Could not create product", {
        description: result.error,
      });
      return;
    }

    toast.success("Product created", {
      description: result.data.name,
    });
    reset(emptyValues(defaultStoreId));
    onSuccess?.(result.data);
  }

  async function confirmUpdate() {
    if (!product || !pendingValues) return;

    const result = await updateProduct({
      id: product.id,
      ...pendingValues,
    });

    if (!result.success) {
      toast.error("Could not update product", {
        description: result.error,
      });
      return;
    }

    toast.success("Product updated", {
      description: result.data.name,
    });
    setPendingValues(null);
    onSuccess?.(result.data);
  }

  return (
    <>
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-6">
        <div className="grid gap-2">
          <Label htmlFor="sku">SKU (optional)</Label>
          <Input
            id="sku"
            placeholder="e.g. SKU-001"
            aria-invalid={Boolean(errors.sku)}
            {...register("sku")}
          />
          {errors.sku ? (
            <p className="text-sm text-destructive">{errors.sku.message}</p>
          ) : null}
        </div>

        <div className="grid gap-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            placeholder="e.g. Instant Noodles"
            aria-invalid={Boolean(errors.name)}
            {...register("name")}
          />
          {errors.name ? (
            <p className="text-sm text-destructive">{errors.name.message}</p>
          ) : null}
        </div>

        <div className="grid gap-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            placeholder="Optional product details"
            aria-invalid={Boolean(errors.description)}
            {...register("description")}
          />
          {errors.description ? (
            <p className="text-sm text-destructive">
              {errors.description.message}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label htmlFor="cost">Cost</Label>
            <Input
              id="cost"
              type="number"
              step="0.01"
              min="0"
              aria-invalid={Boolean(errors.cost)}
              {...register("cost", { valueAsNumber: true })}
            />
            {errors.cost ? (
              <p className="text-sm text-destructive">{errors.cost.message}</p>
            ) : null}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="price">Price</Label>
            <Input
              id="price"
              type="number"
              step="0.01"
              min="0"
              aria-invalid={Boolean(errors.price)}
              {...register("price", { valueAsNumber: true })}
            />
            {errors.price ? (
              <p className="text-sm text-destructive">{errors.price.message}</p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label htmlFor="stock_qty">Stock qty</Label>
            <Input
              id="stock_qty"
              type="number"
              step="1"
              min="0"
              aria-invalid={Boolean(errors.stock_qty)}
              {...register("stock_qty", { valueAsNumber: true })}
            />
            {errors.stock_qty ? (
              <p className="text-sm text-destructive">
                {errors.stock_qty.message}
              </p>
            ) : null}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="threshold">Low stock threshold</Label>
            <Input
              id="threshold"
              type="number"
              step="1"
              min="0"
              placeholder="Optional"
              aria-invalid={Boolean(errors.threshold)}
              {...register("threshold", {
                setValueAs: (value) =>
                  value === "" || value === null || value === undefined
                    ? undefined
                    : Number(value),
              })}
            />
            {errors.threshold ? (
              <p className="text-sm text-destructive">
                {errors.threshold.message}
              </p>
            ) : null}
          </div>
        </div>

        {!isStoreLocked ? (
          <div className="grid gap-2">
            <Label htmlFor="store_id">Store</Label>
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
                    id="store_id"
                    className="w-full"
                    aria-invalid={Boolean(errors.store_id)}
                  >
                    <SelectValue placeholder="Select a store" />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    {storeItems.map((store) => (
                      <SelectItem key={store.value} value={store.value}>
                        {store.label}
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
        ) : (
          <input type="hidden" {...register("store_id")} />
        )}

        <DialogFooter>
          <Button
            type="submit"
            disabled={
              isSubmitting || (!isStoreLocked && stores.length === 0)
            }
          >
            {isSubmitting
              ? "Saving..."
              : isEditing
                ? "Update Product"
                : "Save Product"}
          </Button>
        </DialogFooter>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          setConfirmOpen(open);
          if (!open) setPendingValues(null);
        }}
        title="Save product changes?"
        description={`Update "${pendingValues?.name ?? product?.name ?? ""}"?`}
        confirmLabel="Save changes"
        onConfirm={confirmUpdate}
      />
    </>
  );
}
