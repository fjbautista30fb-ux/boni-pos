import { z } from "zod";

export const cashMovementFormSchema = z.object({
  amount: z.number().positive("Amount must be greater than 0"),
  note: z.string().trim().max(500, "Note is too long").optional(),
  date: z
    .string()
    .trim()
    .min(1, "Date is required")
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
});

export type CashMovementFormValues = z.infer<typeof cashMovementFormSchema>;
