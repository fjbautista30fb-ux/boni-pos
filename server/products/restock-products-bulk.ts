"use server";

import { z } from "zod";

import { restockProduct } from "@/server/products/restock-product";
import type { ProductBulkRestockResult } from "@/server/products/types";
import type { Product } from "@/types/product";

const bulkRestockSchema = z.object({
  items: z
    .array(
      z.object({
        product_id: z.union([z.string().min(1), z.number()]),
        quantity: z
          .number()
          .int("Quantity must be a whole number")
          .min(1, "Quantity must be at least 1"),
        cost: z.number().min(0, "Cost must be 0 or greater").optional(),
        price: z.number().min(0, "Price must be 0 or greater").optional(),
      }),
    )
    .min(1, "Select at least one product to restock"),
  note: z.string().trim().max(500, "Note is too long").optional(),
});

export async function restockProductsBulk(input: {
  items: {
    product_id: string | number;
    quantity: number;
    cost?: number;
    price?: number;
  }[];
  note?: string;
}): Promise<ProductBulkRestockResult> {
  const parsed = bulkRestockSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid bulk restock data",
    };
  }

  const note =
    parsed.data.note && parsed.data.note.length > 0
      ? parsed.data.note
      : undefined;

  const updated: Product[] = [];
  const errors: string[] = [];

  for (const item of parsed.data.items) {
    const result = await restockProduct({
      product_id: item.product_id,
      quantity: item.quantity,
      note,
      cost: item.cost,
      price: item.price,
    });

    if (result.success) {
      updated.push(result.data);
    } else {
      errors.push(`Product ${item.product_id}: ${result.error}`);
    }
  }

  if (updated.length === 0) {
    return {
      success: false,
      error: errors[0] ?? "Could not restock any products",
    };
  }

  return {
    success: true,
    data: updated,
    errors: errors.length > 0 ? errors : undefined,
  };
}
