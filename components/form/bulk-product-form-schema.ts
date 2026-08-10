import { z } from "zod";

export const bulkProductRowSchema = z.object({
  sku: z.string().trim().max(100, "SKU is too long").optional(),
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(200, "Name is too long"),
  cost: z.number().min(0, "Cost must be 0 or greater"),
  price: z.number().min(0, "Price must be 0 or greater"),
  stock_qty: z
    .number()
    .int("Stock must be a whole number")
    .min(0, "Stock must be 0 or greater"),
  threshold: z
    .number()
    .int("Threshold must be a whole number")
    .min(0, "Threshold must be 0 or greater")
    .optional(),
  category_id: z
    .union([z.string(), z.number(), z.literal(""), z.null()])
    .optional(),
  note: z.string().trim().max(1000, "Note is too long").optional(),
  image_url: z.string().url().nullable().optional(),
});

export const bulkProductFormSchema = z.object({
  store_id: z.union([z.string().min(1, "Store is required"), z.number()]),
  rows: z
    .array(bulkProductRowSchema)
    .min(1, "Add at least one product"),
});

export type BulkProductRowValues = z.infer<typeof bulkProductRowSchema>;
export type BulkProductFormValues = z.infer<typeof bulkProductFormSchema>;

export function normalizeBulkCategoryId(
  value: BulkProductRowValues["category_id"],
): string | number | null {
  if (value === undefined || value === null || value === "") return null;
  return value;
}
