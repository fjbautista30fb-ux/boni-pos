export type StockMovementType =
  | "initial"
  | "restock"
  | "sale"
  | "sale_void"
  | "sale_return"
  | "adjustment";

export type StockMovement = {
  id: string | number;
  product_id: string | number;
  store_id: string | number;
  type: StockMovementType;
  quantity: number;
  balance_after: number;
  reference_type: string | null;
  reference_id: string | number | null;
  note: string | null;
  created_at: string;
};

export type StockMovementProduct = {
  name: string;
  sku: string | null;
};

export type StockMovementListItem = StockMovement & {
  product: StockMovementProduct | StockMovementProduct[] | null;
};

export function stockMovementProductName(
  movement: StockMovementListItem,
): string {
  const product = Array.isArray(movement.product)
    ? movement.product[0]
    : movement.product;
  return product?.name ?? `Product #${movement.product_id}`;
}

export function stockMovementProductSku(
  movement: StockMovementListItem,
): string | null {
  const product = Array.isArray(movement.product)
    ? movement.product[0]
    : movement.product;
  return product?.sku ?? null;
}

export function formatStockMovementType(type: StockMovementType): string {
  switch (type) {
    case "initial":
      return "Initial";
    case "restock":
      return "Restock";
    case "sale":
      return "Sale";
    case "sale_void":
      return "Sale void";
    case "sale_return":
      return "Sale return";
    case "adjustment":
      return "Adjustment";
    default:
      return type;
  }
}
