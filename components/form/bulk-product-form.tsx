"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import {
  bulkProductRowSchema,
  type BulkProductRowValues,
} from "@/components/form/bulk-product-form-schema";
import { ProductImagePicker } from "@/components/form/product-image-picker";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  removeProductImage,
  uploadProductImage,
} from "@/lib/products/upload-product-image";
import { createProductsBulk } from "@/server/products/create-products-bulk";
import type { Category } from "@/types/category";
import type { Product } from "@/types/product";
import type { Store } from "@/types/store";

const NONE_CATEGORY = "__none__";

type ProductRowState = {
  id: string;
  sku: string;
  name: string;
  cost: string;
  price: string;
  stock_qty: string;
  threshold: string;
  category_id: string;
  note: string;
  imageFile: File | null;
};

type RowErrors = Partial<Record<keyof BulkProductRowValues, string>>;

let rowIdCounter = 0;

function nextRowId(): string {
  rowIdCounter += 1;
  return `row-${rowIdCounter}`;
}

function createEmptyRow(): ProductRowState {
  return {
    id: nextRowId(),
    sku: "",
    name: "",
    cost: "",
    price: "",
    stock_qty: "",
    threshold: "",
    category_id: "",
    note: "",
    imageFile: null,
  };
}

function createEmptyRows(count: number): ProductRowState[] {
  return Array.from({ length: count }, () => createEmptyRow());
}

function isRowBlank(row: ProductRowState): boolean {
  return (
    row.sku.trim() === "" &&
    row.name.trim() === "" &&
    row.note.trim() === "" &&
    row.cost.trim() === "" &&
    row.price.trim() === "" &&
    row.stock_qty.trim() === "" &&
    row.threshold.trim() === "" &&
    row.category_id.trim() === "" &&
    row.imageFile === null
  );
}

function parseRowInput(row: ProductRowState) {
  return {
    sku: row.sku.trim() ? row.sku.trim() : undefined,
    name: row.name,
    cost: row.cost.trim() === "" ? 0 : Number(row.cost),
    price: row.price.trim() === "" ? 0 : Number(row.price),
    stock_qty: row.stock_qty.trim() === "" ? 0 : Number(row.stock_qty),
    threshold: row.threshold.trim() === "" ? undefined : Number(row.threshold),
    category_id: row.category_id.trim() ? row.category_id.trim() : undefined,
    note: row.note.trim() ? row.note.trim() : undefined,
  };
}

function BulkRowPhotoCell({
  file,
  disabled,
  onFileSelected,
  onClear,
}: {
  file: File | null;
  disabled?: boolean;
  onFileSelected: (file: File) => void;
  onClear: () => void;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return (
    <ProductImagePicker
      variant="compact"
      previewUrl={previewUrl}
      disabled={disabled}
      onFileSelected={onFileSelected}
      onClear={onClear}
    />
  );
}

export function BulkProductForm({
  stores,
  categories = [],
  lockedStoreId,
  onSuccess,
}: {
  stores: Store[];
  categories?: Category[];
  lockedStoreId?: string | number;
  onSuccess?: (products: Product[]) => void;
}) {
  const isStoreLocked = lockedStoreId !== undefined && lockedStoreId !== "";
  const defaultStoreId = isStoreLocked
    ? String(lockedStoreId)
    : String(stores[0]?.id ?? "");

  const [rows, setRows] = useState<ProductRowState[]>(() => createEmptyRows(3));
  const [rowErrors, setRowErrors] = useState<Record<string, RowErrors>>({});
  const [storeId, setStoreId] = useState<string>(defaultStoreId);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const storeItems = useMemo(
    () =>
      stores.map((store) => ({
        value: String(store.id),
        label: store.store_name,
      })),
    [stores],
  );

  const effectiveStoreId = isStoreLocked ? String(lockedStoreId) : storeId;

  const categoryItems = useMemo(() => {
    return categories
      .filter((category) => String(category.store_id) === effectiveStoreId)
      .map((category) => ({
        value: String(category.id),
        label: category.name,
      }));
  }, [categories, effectiveStoreId]);

  const categorySelectItems = useMemo(
    () => [{ value: NONE_CATEGORY, label: "None" }, ...categoryItems],
    [categoryItems],
  );

  function updateRow(id: string, patch: Partial<ProductRowState>) {
    setRows((current) =>
      current.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
    setRowErrors((current) => {
      if (!current[id]) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  function addRow() {
    setRows((current) => [...current, createEmptyRow()]);
  }

  function removeRow(id: string) {
    setRows((current) => {
      if (current.length <= 1) return current;
      return current.filter((row) => row.id !== id);
    });
    setRowErrors((current) => {
      if (!current[id]) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (!isStoreLocked && (effectiveStoreId === "" || effectiveStoreId === undefined)) {
      toast.error("Select a store to continue");
      return;
    }

    const nextErrors: Record<string, RowErrors> = {};
    const prepared: { rowId: string; values: BulkProductRowValues; file: File | null }[] =
      [];

    for (const row of rows) {
      if (isRowBlank(row)) continue;

      const parsed = bulkProductRowSchema.safeParse(parseRowInput(row));
      if (!parsed.success) {
        const fieldErrors: RowErrors = {};
        for (const issue of parsed.error.issues) {
          const key = issue.path[0] as keyof BulkProductRowValues | undefined;
          if (key && !fieldErrors[key]) {
            fieldErrors[key] = issue.message;
          }
        }
        nextErrors[row.id] = fieldErrors;
        continue;
      }

      prepared.push({
        rowId: row.id,
        values: parsed.data,
        file: row.imageFile,
      });
    }

    setRowErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      toast.error("Fix the highlighted rows before saving");
      return;
    }

    if (prepared.length === 0) {
      toast.error("Add at least one product");
      return;
    }

    setIsSubmitting(true);

    const uploadedUrls: string[] = [];
    const rowsWithImages: BulkProductRowValues[] = [];

    try {
      for (const item of prepared) {
        let image_url: string | null = null;
        if (item.file) {
          const uploaded = await uploadProductImage({
            file: item.file,
            storeId: effectiveStoreId,
          });
          if (!uploaded.success) {
            for (const url of uploadedUrls) {
              void removeProductImage(url);
            }
            toast.error("Could not upload photo", {
              description: uploaded.error,
            });
            setIsSubmitting(false);
            return;
          }
          image_url = uploaded.publicUrl;
          uploadedUrls.push(uploaded.publicUrl);
        }
        rowsWithImages.push({
          ...item.values,
          image_url,
        });
      }

      const result = await createProductsBulk({
        store_id: effectiveStoreId,
        rows: rowsWithImages,
      });

      if (!result.success) {
        for (const url of uploadedUrls) {
          void removeProductImage(url);
        }
        toast.error("Could not save products", {
          description: result.error,
        });
        setIsSubmitting(false);
        return;
      }

      toast.success(
        `Added ${result.data.length} product${result.data.length === 1 ? "" : "s"}`,
      );
      setRows(createEmptyRows(3));
      setRowErrors({});
      onSuccess?.(result.data);
    } finally {
      setIsSubmitting(false);
    }
  }

  const errorEntries = rows
    .map((row, index) => ({ index, errors: rowErrors[row.id] }))
    .filter(
      (entry): entry is { index: number; errors: RowErrors } =>
        Boolean(entry.errors) && Object.keys(entry.errors!).length > 0,
    );

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      {!isStoreLocked ? (
        <div className="grid gap-2 sm:max-w-64">
          <Label htmlFor="bulk_product_store">Store</Label>
          <Select
            value={storeId === "" ? null : storeId}
            onValueChange={(value) => {
              if (value != null) {
                setStoreId(value);
                setRows((current) =>
                  current.map((row) => ({ ...row, category_id: "" })),
                );
              }
            }}
            items={storeItems}
            modal={false}
          >
            <SelectTrigger id="bulk_product_store" className="w-full">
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
        </div>
      ) : null}

      <div className="max-h-[50vh] overflow-y-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-24">Photo</TableHead>
              <TableHead className="w-28">SKU</TableHead>
              <TableHead className="min-w-40">Name</TableHead>
              <TableHead className="min-w-36">Category</TableHead>
              <TableHead className="w-24">Cost</TableHead>
              <TableHead className="w-24">Price</TableHead>
              <TableHead className="w-20">Stock</TableHead>
              <TableHead className="w-20">Threshold</TableHead>
              <TableHead className="min-w-32">Note</TableHead>
              <TableHead className="w-9" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const errors = rowErrors[row.id];

              return (
                <TableRow key={row.id}>
                  <TableCell className="p-1.5">
                    <BulkRowPhotoCell
                      file={row.imageFile}
                      disabled={isSubmitting}
                      onFileSelected={(file) =>
                        updateRow(row.id, { imageFile: file })
                      }
                      onClear={() => updateRow(row.id, { imageFile: null })}
                    />
                  </TableCell>
                  <TableCell className="p-1.5">
                    <Input
                      value={row.sku}
                      onChange={(event) =>
                        updateRow(row.id, { sku: event.target.value })
                      }
                      placeholder="SKU-001"
                      aria-label="SKU"
                      aria-invalid={Boolean(errors?.sku)}
                      className="h-8"
                    />
                  </TableCell>
                  <TableCell className="p-1.5">
                    <Input
                      value={row.name}
                      onChange={(event) =>
                        updateRow(row.id, { name: event.target.value })
                      }
                      placeholder="Product name"
                      aria-label="Name"
                      aria-invalid={Boolean(errors?.name)}
                      className="h-8"
                    />
                  </TableCell>
                  <TableCell className="p-1.5">
                    <Select
                      value={
                        row.category_id === "" ? NONE_CATEGORY : row.category_id
                      }
                      onValueChange={(value) => {
                        if (value == null) return;
                        updateRow(row.id, {
                          category_id: value === NONE_CATEGORY ? "" : value,
                        });
                      }}
                      items={categorySelectItems}
                      modal={false}
                    >
                      <SelectTrigger
                        className="h-8 w-full"
                        aria-label="Category"
                        aria-invalid={Boolean(errors?.category_id)}
                      >
                        <SelectValue placeholder="Category" />
                      </SelectTrigger>
                      <SelectContent alignItemWithTrigger={false}>
                        {categorySelectItems.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="p-1.5">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      value={row.cost}
                      onChange={(event) =>
                        updateRow(row.id, { cost: event.target.value })
                      }
                      placeholder="0.00"
                      aria-label="Cost"
                      aria-invalid={Boolean(errors?.cost)}
                      className="h-8 text-right tabular-nums"
                    />
                  </TableCell>
                  <TableCell className="p-1.5">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      value={row.price}
                      onChange={(event) =>
                        updateRow(row.id, { price: event.target.value })
                      }
                      placeholder="0.00"
                      aria-label="Price"
                      aria-invalid={Boolean(errors?.price)}
                      className="h-8 text-right tabular-nums"
                    />
                  </TableCell>
                  <TableCell className="p-1.5">
                    <Input
                      type="number"
                      step="1"
                      min="0"
                      inputMode="numeric"
                      value={row.stock_qty}
                      onChange={(event) =>
                        updateRow(row.id, { stock_qty: event.target.value })
                      }
                      placeholder="0"
                      aria-label="Initial stock"
                      aria-invalid={Boolean(errors?.stock_qty)}
                      className="h-8 text-right tabular-nums"
                    />
                  </TableCell>
                  <TableCell className="p-1.5">
                    <Input
                      type="number"
                      step="1"
                      min="0"
                      inputMode="numeric"
                      value={row.threshold}
                      onChange={(event) =>
                        updateRow(row.id, { threshold: event.target.value })
                      }
                      placeholder="Optional"
                      aria-label="Low stock threshold"
                      aria-invalid={Boolean(errors?.threshold)}
                      className="h-8 text-right tabular-nums"
                    />
                  </TableCell>
                  <TableCell className="p-1.5">
                    <Input
                      value={row.note}
                      onChange={(event) =>
                        updateRow(row.id, { note: event.target.value })
                      }
                      placeholder="Optional note"
                      aria-label="Note"
                      aria-invalid={Boolean(errors?.note)}
                      className="h-8"
                    />
                  </TableCell>
                  <TableCell className="p-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => removeRow(row.id)}
                      disabled={rows.length <= 1 || isSubmitting}
                      aria-label="Remove row"
                    >
                      <Trash2Icon />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={addRow}
          disabled={isSubmitting}
        >
          <PlusIcon data-icon="inline-start" />
          Add row
        </Button>
      </div>

      {errorEntries.length > 0 ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          <ul className="list-inside list-disc space-y-0.5">
            {errorEntries.map(({ index, errors }) =>
              Object.values(errors).map((message, messageIndex) => (
                <li key={`${index}-${messageIndex}`}>
                  Row {index + 1}: {message}
                </li>
              )),
            )}
          </ul>
        </div>
      ) : null}

      <DialogFooter>
        <Button
          type="submit"
          disabled={isSubmitting || (!isStoreLocked && stores.length === 0)}
        >
          {isSubmitting ? "Saving..." : "Save Products"}
        </Button>
      </DialogFooter>
    </form>
  );
}
