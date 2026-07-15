import { z } from "zod";

export const restockFormSchema = z.object({
  quantity: z
    .number()
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1"),
  note: z.string().trim().max(500, "Note is too long").optional(),
  cost: z.number().min(0, "Cost must be 0 or greater").optional(),
});

export type RestockFormValues = z.infer<typeof restockFormSchema>;
