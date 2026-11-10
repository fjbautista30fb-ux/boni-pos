import { z } from "zod";

export const signupFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100, "Name is too long"),
  store_name: z
    .string()
    .trim()
    .min(1, "Store name is required")
    .max(80, "Store name is too long"),
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export type SignupFormValues = z.infer<typeof signupFormSchema>;
