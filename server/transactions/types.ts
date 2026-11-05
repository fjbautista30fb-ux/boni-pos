import type { Transaction } from "@/types/transaction";

export type CreateSaleResult =
  | { success: true; data: { id: Transaction["id"] } }
  | { success: false; error: string };

export type CreateSaleReturnResult =
  | { success: true; data: { id: string | number } }
  | { success: false; error: string };

export type DeleteSaleResult =
  | { success: true; data: { id: Transaction["id"] } }
  | { success: false; error: string };
