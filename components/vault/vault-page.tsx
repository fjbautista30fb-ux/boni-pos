"use client";

import { useMemo, useState } from "react";

import { CashDrawerDateFilters } from "@/components/cash-drawer/cash-drawer-date-filters";
import { CashTransactionsTable } from "@/components/cash-drawer/cash-transactions-table";
import { ManagementModal } from "@/components/management/management-modal";
import { PageHeader } from "@/components/management/page-header";
import { VaultSummaryCards } from "@/components/vault/vault-summary-cards";
import { computeCashBalances } from "@/lib/cash/compute-cash-balances";
import {
  filterCashTransactionsByDate,
  formatCashMoney,
  getCashTransactionTypeLabel,
} from "@/lib/cash/cash-transaction-display";
import type {
  CashTransaction,
  CashTransactionType,
} from "@/types/cash-transaction";

const VAULT_TRANSFER_TYPES = new Set<CashTransactionType>([
  "transfer_to_vault",
  "transfer_from_vault",
]);

function isVaultTransfer(row: CashTransaction) {
  return VAULT_TRANSFER_TYPES.has(row.type);
}

export function VaultPage({
  initialTransactions,
}: {
  initialTransactions: CashTransaction[];
}) {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [noteTarget, setNoteTarget] = useState<CashTransaction | null>(null);

  const balances = useMemo(
    () => computeCashBalances(initialTransactions),
    [initialTransactions],
  );

  const vaultTransfers = useMemo(
    () => initialTransactions.filter(isVaultTransfer),
    [initialTransactions],
  );

  const filteredTransfers = useMemo(
    () => filterCashTransactionsByDate(vaultTransfers, dateFrom, dateTo),
    [vaultTransfers, dateFrom, dateTo],
  );

  const hasDateFilter = Boolean(dateFrom || dateTo);

  const filterSummary =
    vaultTransfers.length === 0
      ? "No vault transfers yet."
      : filteredTransfers.length === 0
        ? "No transfers match your date range."
        : hasDateFilter
          ? `${filteredTransfers.length} of ${vaultTransfers.length} ${vaultTransfers.length === 1 ? "transfer" : "transfers"}`
          : `${vaultTransfers.length} ${vaultTransfers.length === 1 ? "transfer" : "transfers"}`;

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <PageHeader
            title="Vault"
            description="View vault balance and transfers with the cash drawer"
          />

          <VaultSummaryCards balances={balances} />

          <CashDrawerDateFilters
            dateFrom={dateFrom}
            dateTo={dateTo}
            onDateFromChange={setDateFrom}
            onDateToChange={setDateTo}
            summary={filterSummary}
          />

          <CashTransactionsTable
            transactions={filteredTransfers}
            totalCount={vaultTransfers.length}
            onViewNote={setNoteTarget}
            amountPerspective="vault"
          />
        </div>
      </div>

      <ManagementModal
        open={noteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setNoteTarget(null);
        }}
        title="Note"
        description={
          noteTarget
            ? `${getCashTransactionTypeLabel(noteTarget.type, noteTarget.direction)} · ${formatCashMoney(noteTarget.amount)}`
            : undefined
        }
      >
        <p className="text-sm whitespace-pre-wrap">
          {noteTarget?.note?.trim() || "No note for this transaction."}
        </p>
      </ManagementModal>
    </div>
  );
}
