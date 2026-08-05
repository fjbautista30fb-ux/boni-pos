import type { CashTransaction } from "@/types/cash-transaction";

export type CashBalances = {
  drawerCash: number;
  vaultCash: number;
  totalCash: number;
};

export function computeCashBalances(
  transactions: CashTransaction[],
): CashBalances {
  let drawerCash = 0;
  let vaultCash = 0;

  for (const row of transactions) {
    const amount = Number(row.amount);
    const signed = row.direction === "IN" ? amount : -amount;
    drawerCash += signed;

    if (row.type === "transfer_to_vault") {
      vaultCash += amount;
    } else if (row.type === "transfer_from_vault") {
      vaultCash -= amount;
    }
  }

  return {
    drawerCash,
    vaultCash,
    totalCash: drawerCash + vaultCash,
  };
}
