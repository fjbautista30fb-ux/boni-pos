import type { Product } from "@/types/product";

export type ProductActionResult =
  | { success: true; data: Product }
  | { success: false; error: string };

export type ProductDeleteResult =
  | { success: true; data: { id: string | number } }
  | { success: false; error: string };

export type ProductBulkRestockResult =
  | {
      success: true;
      data: Product[];
      errors?: string[];
    }
  | { success: false; error: string };

export type ProductBulkCreateResult =
  | { success: true; data: Product[] }
  | { success: false; error: string };

export type ProductBulkDeleteResult =
  | { success: true; data: (string | number)[]; errors?: string[] }
  | { success: false; error: string };

export type ProductBulkDeactivateResult =
  | { success: true; data: (string | number)[] }
  | { success: false; error: string };
