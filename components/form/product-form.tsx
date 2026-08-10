"use client";

import { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import {
  productFormSchema,
  type ProductFormValues,
} from "@/components/form/product-form-schema";
import { ProductImagePicker } from "@/components/form/product-image-picker";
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
import {
  removeProductImage,
  uploadProductImage,
} from "@/lib/products/upload-product-image";
import { createProduct } from "@/server/products/create-product";
import { deactivateProductsBulk } from "@/server/products/deactivate-products-bulk";
import { updateProduct } from "@/server/products/update-product";
import type { Category } from "@/types/category";
import type { Product } from "@/types/product";
import type { Store } from "@/types/store";

const NONE_CATEGORY = "__none__";

function emptyValues(storeId?: string | number): ProductFormValues {
  return {
    sku: "",
    name: "",
    description: "",
    cost: 0,
    price: 0,
    stock_qty: 0,
    threshold: undefined,
    category_id: "",
    store_id: storeId === undefined || storeId === "" ? "" : String(storeId),
    image_url: null,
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
    category_id:
      product.category_id === null || product.category_id === undefined
        ? ""
        : String(product.category_id),
    store_id: String(product.store_id),
    image_url: product.image_url ?? null,
  };
}

export function ProductForm({
  product,
  stores,
  categories = [],
  lockedStoreId,
  onSuccess,
  onDeactivated,
}: {
  product?: Product | null;
  stores: Store[];
  categories?: Category[];
  lockedStoreId?: string | number;
  onSuccess?: (product: Product) => void;
  onDeactivated?: (id: string | number) => void;
}) {
  const isEditing = Boolean(product);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deactivateConfirmOpen, setDeactivateConfirmOpen] = useState(false);
  const [pendingValues, setPendingValues] = useState<ProductFormValues | null>(
    null,
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(
    product?.image_url ?? null,
  );
  const [imageRemoved, setImageRemoved] = useState(false);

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
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: product
      ? productToValues(product)
      : emptyValues(defaultStoreId),
  });

  const selectedStoreId = useWatch({ control, name: "store_id" });
  const selectedCategoryId = useWatch({ control, name: "category_id" });

  const categoryItems = useMemo(() => {
    const storeKey = String(selectedStoreId || defaultStoreId || "");
    return categories
      .filter((category) => String(category.store_id) === storeKey)
      .map((category) => ({
        value: String(category.id),
        label: category.name,
      }));
  }, [categories, selectedStoreId, defaultStoreId]);

  const categorySelectItems = useMemo(
    () => [{ value: NONE_CATEGORY, label: "No category" }, ...categoryItems],
    [categoryItems],
  );

  useEffect(() => {
    reset(
      product ? productToValues(product) : emptyValues(defaultStoreId),
    );
    setSelectedFile(null);
    setPreviewUrl(product?.image_url ?? null);
    setImageRemoved(false);
  }, [product, defaultStoreId, reset]);

  useEffect(() => {
    if (!selectedFile) return;
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  useEffect(() => {
    if (
      selectedCategoryId === "" ||
      selectedCategoryId === null ||
      selectedCategoryId === undefined
    ) {
      return;
    }

    const stillValid = categoryItems.some(
      (item) => item.value === String(selectedCategoryId),
    );
    if (!stillValid) {
      setValue("category_id", "");
    }
  }, [categoryItems, selectedCategoryId, setValue]);

  async function resolveImageUrl(
    values: ProductFormValues,
  ): Promise<
    | { success: true; image_url: string | null; previousUrl: string | null }
    | { success: false; error: string }
  > {
    const previousUrl = product?.image_url ?? null;

    if (selectedFile) {
      const uploaded = await uploadProductImage({
        file: selectedFile,
        storeId: values.store_id,
      });
      if (!uploaded.success) {
        return { success: false, error: uploaded.error };
      }
      return {
        success: true,
        image_url: uploaded.publicUrl,
        previousUrl,
      };
    }

    if (imageRemoved) {
      return { success: true, image_url: null, previousUrl };
    }

    return {
      success: true,
      image_url: previousUrl,
      previousUrl: null,
    };
  }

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
    const imageResult = await resolveImageUrl(values);
    if (!imageResult.success) {
      toast.error("Could not upload photo", {
        description: imageResult.error,
      });
      return;
    }

    const result = await createProduct({
      ...values,
      image_url: imageResult.image_url,
    });

    if (!result.success) {
      if (imageResult.image_url) {
        void removeProductImage(imageResult.image_url);
      }
      toast.error("Could not create product", {
        description: result.error,
      });
      return;
    }

    toast.success("Product created", {
      description: result.data.name,
    });
    reset(emptyValues(defaultStoreId));
    setSelectedFile(null);
    setPreviewUrl(null);
    setImageRemoved(false);
    onSuccess?.(result.data);
  }

  async function confirmUpdate() {
    if (!product || !pendingValues) return;

    const imageResult = await resolveImageUrl(pendingValues);
    if (!imageResult.success) {
      toast.error("Could not upload photo", {
        description: imageResult.error,
      });
      return;
    }

    const result = await updateProduct({
      id: product.id,
      ...pendingValues,
      image_url: imageResult.image_url,
    });

    if (!result.success) {
      if (selectedFile && imageResult.image_url) {
        void removeProductImage(imageResult.image_url);
      }
      toast.error("Could not update product", {
        description: result.error,
      });
      return;
    }

    if (imageResult.previousUrl) {
      void removeProductImage(imageResult.previousUrl);
    }

    toast.success("Product updated", {
      description: result.data.name,
    });
    setPendingValues(null);
    setSelectedFile(null);
    setPreviewUrl(result.data.image_url ?? null);
    setImageRemoved(false);
    onSuccess?.(result.data);
  }

  function clearImage() {
    setSelectedFile(null);
    setPreviewUrl(null);
    setImageRemoved(true);
  }

  function onImageSelected(file: File) {
    setSelectedFile(file);
    setImageRemoved(false);
  }

  async function confirmDeactivate() {
    if (!product) return;

    const result = await deactivateProductsBulk({
      ids: [product.id],
    });

    if (!result.success) {
      toast.error("Could not deactivate product", {
        description: result.error,
      });
      return;
    }

    toast.success("Product deactivated", {
      description: product.name,
    });
    onDeactivated?.(product.id);
  }

  return (
    <>
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-6">
        <ProductImagePicker
          previewUrl={previewUrl}
          disabled={isSubmitting}
          onFileSelected={onImageSelected}
          onClear={clearImage}
        />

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

        <div className="grid gap-2">
          <Label htmlFor="category_id">Category</Label>
          <Controller
            name="category_id"
            control={control}
            render={({ field }) => (
              <Select
                value={
                  field.value === "" ||
                  field.value === null ||
                  field.value === undefined
                    ? NONE_CATEGORY
                    : String(field.value)
                }
                onValueChange={(value) => {
                  if (value == null) return;
                  field.onChange(value === NONE_CATEGORY ? "" : value);
                }}
                items={categorySelectItems}
                modal={false}
              >
                <SelectTrigger
                  id="category_id"
                  className="w-full"
                  aria-invalid={Boolean(errors.category_id)}
                >
                  <SelectValue placeholder="Select a category" />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {categorySelectItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {errors.category_id ? (
            <p className="text-sm text-destructive">
              {String(errors.category_id.message)}
            </p>
          ) : null}
          {categoryItems.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No categories yet — add one from the category rail.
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

        <div
          className={
            isEditing ? "grid gap-2" : "grid grid-cols-2 gap-4"
          }
        >
          {!isEditing ? (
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
          ) : null}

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

        <DialogFooter
          className={isEditing ? "gap-2 sm:justify-between" : undefined}
        >
          {isEditing ? (
            <Button
              type="button"
              variant="destructive"
              disabled={isSubmitting}
              onClick={() => setDeactivateConfirmOpen(true)}
            >
              Deactivate
            </Button>
          ) : null}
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

      <ConfirmDialog
        open={deactivateConfirmOpen}
        onOpenChange={setDeactivateConfirmOpen}
        title="Deactivate product?"
        description={`Deactivate "${product?.name ?? ""}"? It will be removed from inventory and can no longer be sold.`}
        confirmLabel="Deactivate"
        destructive
        onConfirm={confirmDeactivate}
      />
    </>
  );
}
