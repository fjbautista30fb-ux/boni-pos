"use server";

import { z } from "zod";

import { deleteProduct } from "@/server/products/delete-product";
import type { ProductBulkDeleteResult } from "@/server/products/types";

const bulkDeleteSchema = z.object({
  ids: z
    .array(z.union([z.string().min(1), z.number()]))
    .min(1, "Select at least one product to delete"),
});

export async function deleteProductsBulk(input: {
  ids: (string | number)[];
}): Promise<ProductBulkDeleteResult> {
  const parsed = bulkDeleteSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid bulk delete data",
    };
  }

  const deletedIds: (string | number)[] = [];
  const errors: string[] = [];

  for (const id of parsed.data.ids) {
    const result = await deleteProduct({ id });

    if (result.success) {
      deletedIds.push(result.data.id);
    } else {
      errors.push(`Product ${id}: ${result.error}`);
    }
  }

  if (deletedIds.length === 0) {
    return {
      success: false,
      error: errors[0] ?? "Could not delete any products",
    };
  }

  return {
    success: true,
    data: deletedIds,
    errors: errors.length > 0 ? errors : undefined,
  };
}
