import type { Customer, CustomerPayment } from "@/types/customer";

export type CustomerActionResult =
  | { success: true; data: Customer }
  | { success: false; error: string };

export type CollectPaymentResult =
  | {
      success: true;
      data: {
        payment: CustomerPayment;
        applied: number;
        remainingOwed: number;
      };
    }
  | { success: false; error: string };

export type VoidPaymentResult =
  | {
      success: true;
      data: { id: string | number; amount: number };
    }
  | { success: false; error: string };
