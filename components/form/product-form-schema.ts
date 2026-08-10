import { z } from "zod";

export const productFormSchema = z.object({
  sku: z.string().trim().max(100, "SKU is too long").optional(),
  name: z
    .string()
    .trim()
    .min(1, "Product name is required")
    .max(200, "Product name is too long"),
  description: z.string().trim().max(1000, "Description is too long").optional(),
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
  store_id: z.union([z.string().min(1, "Store is required"), z.number()]),
  image_url: z.string().url().nullable().optional(),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;

export function normalizeCategoryId(
  value: ProductFormValues["category_id"],
): string | number | null {
  if (value === undefined || value === null || value === "") return null;
  return value;
}
