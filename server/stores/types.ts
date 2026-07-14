import type { Store } from "@/types/store";

export type StoreActionResult =
  | { success: true; data: Store }
  | { success: false; error: string };
