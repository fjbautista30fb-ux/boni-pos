import type {
  Transaction,
  TransactionSaleItem,
  TransactionWithItems,
} from "@/types/transaction";

export const TRANSACTION_WITH_ITEMS_SELECT = `
  id,
  store_id,
  total_amount,
  total_cost,
  amount_paid,
  payment_mode,
  payment_status,
  created_at,
  transaction_item (
    id,
    product_id,
    quantity,
    price,
    product ( name )
  )
`;

type TransactionItemRow = {
  id: string | number;
  product_id: string | number | null;
  quantity: number;
  price: number;
  product: { name: string } | { name: string }[] | null;
};

export type TransactionRow = Transaction & {
  transaction_item: TransactionItemRow[] | null;
};

function mapSaleItem(row: TransactionItemRow): TransactionSaleItem {
  const product = Array.isArray(row.product) ? row.product[0] : row.product;

  return {
    id: row.id,
    product_id: row.product_id,
    quantity: row.quantity,
    price: row.price,
    product_name: product?.name ?? null,
  };
}

export function mapTransactionRows(
  rows: TransactionRow[] | null | undefined,
): TransactionWithItems[] {
  return (rows ?? []).map((row) => {
    const { transaction_item, ...transaction } = row;
    return {
      ...transaction,
      items: (transaction_item ?? []).map(mapSaleItem),
    };
  });
}
