import { z } from "zod";

export const storeFormSchema = z.object({
  store_name: z
    .string()
    .trim()
    .min(1, "Store name is required")
    .max(100, "Store name is too long"),
});

export type StoreFormValues = z.infer<typeof storeFormSchema>;
