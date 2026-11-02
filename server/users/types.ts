import type { AdminUser } from "@/types/admin-user";

export type UserActionResult =
  | { success: true; data: AdminUser }
  | { success: false; error: string };
