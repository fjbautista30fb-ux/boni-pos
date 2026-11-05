import { z } from "zod";

export const cashCountFormSchema = z.object({
  counted: z
    .number({ error: "Enter the counted amount" })
    .min(0, "Counted cash cannot be negative"),
  note: z.string().trim().max(500, "Note is too long").optional(),
  date: z
    .string()
    .trim()
    .min(1, "Date is required")
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
});

export type CashCountFormValues = z.infer<typeof cashCountFormSchema>;
