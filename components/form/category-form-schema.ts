import { z } from "zod";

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
    .max(80, "Icon name is too long"),
  store_id: z.union([z.string().min(1, "Store is required"), z.number()]),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;
