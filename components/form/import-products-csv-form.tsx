"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";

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
import { createProductsBulk } from "@/server/products/create-products-bulk";
import type { Category } from "@/types/category";
import type { Product } from "@/types/product";
import type { Store } from "@/types/store";

type CsvRow = {
  sku?: string;
  name: string;
  cost: number;
  price: number;
  stock_qty: number;
  threshold?: number;
  category_id?: string | number | null;
  note?: string;
};

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (char === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  cells.push(current.trim());
  return cells;
}

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, "_");
}

function parseNumber(value: string | undefined, fallback = 0): number {
  if (value === undefined || value.trim() === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function parseOptionalInt(value: string | undefined): number | undefined {
  if (value === undefined || value.trim() === "") return undefined;
  const n = Number(value);
  if (!Number.isFinite(n)) return undefined;
  return Math.trunc(n);
}

export function ImportProductsCsvForm({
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

  const [storeId, setStoreId] = useState(defaultStoreId);
  const [fileName, setFileName] = useState<string | null>(null);
  const [previewCount, setPreviewCount] = useState(0);
  const [rows, setRows] = useState<CsvRow[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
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

  const categoryByName = useMemo(() => {
    const map = new Map<string, string>();
    for (const category of categories) {
      if (String(category.store_id) !== effectiveStoreId) continue;
      map.set(category.name.trim().toLowerCase(), String(category.id));
    }
    return map;
  }, [categories, effectiveStoreId]);

  async function handleFileChange(file: File | null) {
    setFileName(file?.name ?? null);
    setParseError(null);
    setRows([]);
    setPreviewCount(0);

    if (!file) return;

    const text = await file.text();
    const lines = text
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      setParseError("CSV needs a header row and at least one product row.");
      return;
    }

    const headers = splitCsvLine(lines[0] ?? "").map(normalizeHeader);
    const nameIndex = headers.indexOf("name");
    if (nameIndex < 0) {
      setParseError('Missing required column: "name".');
      return;
    }

    const indexOf = (key: string) => headers.indexOf(key);
    const parsedRows: CsvRow[] = [];
    const errors: string[] = [];

    for (let i = 1; i < lines.length; i += 1) {
      const cells = splitCsvLine(lines[i] ?? "");
      const name = (cells[nameIndex] ?? "").trim();
      if (!name) {
        errors.push(`Row ${i + 1}: name is required`);
        continue;
      }

      const categoryRaw = (cells[indexOf("category")] ?? "").trim();
      let categoryId: string | null = null;
      if (categoryRaw) {
        categoryId =
          categoryByName.get(categoryRaw.toLowerCase()) ??
          (/^\d+$/.test(categoryRaw) ? categoryRaw : null);
        if (!categoryId) {
          errors.push(
            `Row ${i + 1}: unknown category "${categoryRaw}" (left uncategorized)`,
          );
        }
      }

      parsedRows.push({
        sku: (cells[indexOf("sku")] ?? "").trim() || undefined,
        name,
        cost: parseNumber(cells[indexOf("cost")]),
        price: parseNumber(cells[indexOf("price")]),
        stock_qty: Math.trunc(parseNumber(cells[indexOf("stock_qty")])),
        threshold: parseOptionalInt(cells[indexOf("threshold")]),
        category_id: categoryId,
        note:
          (cells[indexOf("note")] ?? cells[indexOf("description")] ?? "").trim() ||
          undefined,
      });
    }

    if (parsedRows.length === 0) {
      setParseError(errors[0] ?? "No valid product rows found.");
      return;
    }

    setRows(parsedRows);
    setPreviewCount(parsedRows.length);
    if (errors.length > 0) {
      toast.warning("CSV parsed with warnings", {
        description: errors.slice(0, 3).join(" · "),
      });
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (!isStoreLocked && !effectiveStoreId) {
      toast.error("Select a store to continue");
      return;
    }

    if (rows.length === 0) {
      toast.error("Choose a CSV file first");
      return;
    }

    setIsSubmitting(true);
    const result = await createProductsBulk({
      store_id: effectiveStoreId,
      rows,
    });
    setIsSubmitting(false);

    if (!result.success) {
      toast.error("Could not import products", {
        description: result.error,
      });
      return;
    }

    toast.success(
      `Imported ${result.data.length} product${result.data.length === 1 ? "" : "s"}`,
    );
    onSuccess?.(result.data);
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      {!isStoreLocked ? (
        <div className="grid gap-2 sm:max-w-64">
          <Label htmlFor="csv_import_store">Store</Label>
          <Select
            value={storeId === "" ? null : storeId}
            onValueChange={(value) => {
              if (value != null) {
                setStoreId(value);
                setRows([]);
                setPreviewCount(0);
                setParseError(null);
              }
            }}
            items={storeItems}
            modal={false}
          >
            <SelectTrigger id="csv_import_store" className="w-full">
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

      <div className="grid gap-2">
        <Label htmlFor="csv_file">CSV file</Label>
        <Input
          id="csv_file"
          type="file"
          accept=".csv,text/csv"
          onChange={(event) => {
            void handleFileChange(event.target.files?.[0] ?? null);
          }}
        />
        <p className="text-xs text-muted-foreground">
          Headers: sku, name, cost, price, stock_qty, threshold, category, note
        </p>
        {fileName ? (
          <p className="text-sm">
            {fileName}
            {previewCount > 0 ? ` · ${previewCount} products ready` : null}
          </p>
        ) : null}
        {parseError ? (
          <p className="text-sm text-destructive">{parseError}</p>
        ) : null}
      </div>

      <DialogFooter>
        <Button
          type="submit"
          disabled={
            isSubmitting ||
            rows.length === 0 ||
            (!isStoreLocked && stores.length === 0)
          }
        >
          {isSubmitting ? "Importing..." : "Import Products"}
        </Button>
      </DialogFooter>
    </form>
  );
}
