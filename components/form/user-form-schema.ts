import { z } from "zod";

const baseShape = {
  name: z.string().trim().min(1, "Name is required").max(100, "Name is too long"),
  role: z.enum(["admin", "seller"]),
  store_ids: z.array(z.string()),
};

const storesRule = (value: { role: string; store_ids: string[] }) =>
  value.role !== "seller" || value.store_ids.length > 0;
const storesMessage = {
  message: "Assign at least one store to a seller",
  path: ["store_ids"],
};

export const userCreateSchema = z
  .object({
    ...baseShape,
    email: z.string().trim().email("Enter a valid email"),
    password: z.string().min(8, "Password must be at least 8 characters"),
  })
  .refine(storesRule, storesMessage);

export const userUpdateSchema = z
  .object({
    ...baseShape,
    email: z.string().optional(),
    password: z
      .string()
      .optional()
      .refine(
        (value) => !value || value.length >= 8,
        "Password must be at least 8 characters",
      ),
  })
  .refine(storesRule, storesMessage);

export type UserFormValues = z.infer<typeof userCreateSchema>;
