import type { CashTransaction } from "@/types/cash-transaction";

export type CashBalances = {
  drawerCash: number;
  vaultCash: number;
  totalCash: number;
  /** Owner hand deposits minus withdrawals (`opening_cash`). */
  netOwnerDeposit: number;
};

export function computeCashBalances(
  transactions: CashTransaction[],
): CashBalances {
  let drawerCash = 0;
  let vaultCash = 0;
  let netOwnerDeposit = 0;

  for (const row of transactions) {
    const amount = Number(row.amount);

    if (row.type === "opening_cash") {
      netOwnerDeposit += row.direction === "IN" ? amount : -amount;
    }

    if (row.type === "vault_deposit") {
      vaultCash += amount;
      continue;
    }

    if (row.type === "vault_withdrawal") {
      vaultCash -= amount;
      continue;
    }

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
    netOwnerDeposit,
  };
}
