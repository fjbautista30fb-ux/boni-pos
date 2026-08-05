import type { CashTransaction } from "@/types/cash-transaction";

export type CashMovementActionResult =
  | { success: true; data: CashTransaction }
  | { success: false; error: string };
