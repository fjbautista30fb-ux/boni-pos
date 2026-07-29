import { z } from "zod";

import { DEFAULT_CATEGORY_ICON } from "@/lib/category-icons";

export const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Category name is required")
    .max(100, "Category name is too long"),
  description: z
    .string()
    .trim()
    .max(500, "Description is too long")
    .optional(),
  icon: z
    .string()
    .trim()
    .min(1, "Icon is required")
    .max(80, "Icon name is too long")
    .default(DEFAULT_CATEGORY_ICON),
  store_id: z.union([z.string().min(1, "Store is required"), z.number()]),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;
