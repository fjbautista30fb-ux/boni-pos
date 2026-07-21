import { z } from "zod";

export const customerFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(120, "Name is too long"),
  phone: z.string().trim().max(40, "Phone is too long").optional(),
  note: z.string().trim().max(500, "Note is too long").optional(),
});

export type CustomerFormValues = z.infer<typeof customerFormSchema>;
