"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowDownToLineIcon,
  ArrowUpFromLineIcon,
  CalculatorIcon,
} from "lucide-react";

import { CashDrawerDateFilters } from "@/components/cash-drawer/cash-drawer-date-filters";
import { CashDrawerSummaryCards } from "@/components/cash-drawer/cash-drawer-summary-cards";
import { CashLastCountCard } from "@/components/cash-drawer/cash-last-count-card";
import { CashShiftCard } from "@/components/cash-drawer/cash-shift-card";
import { CashTodaySummary } from "@/components/cash-drawer/cash-today-summary";
import { CashTransactionsTable } from "@/components/cash-drawer/cash-transactions-table";
import { CashCountForm } from "@/components/form/cash-count-form";
import { CashShiftForm } from "@/components/form/cash-shift-form";
import { CashMovementForm } from "@/components/form/cash-movement-form";
import { ManagementModal } from "@/components/management/management-modal";
import { PageHeader } from "@/components/management/page-header";
import { Button } from "@/components/ui/button";
import { computeCashBalances } from "@/lib/cash/compute-cash-balances";
import { todayKey } from "@/lib/app-time";
import {
  computeDaySummary,
  computeShiftSummary,
} from "@/lib/cash/compute-today-summary";
import {
  filterCashTransactionsByDate,
  formatCashMoney,
  getCashTransactionTypeLabel,
  sortCashTransactions,
} from "@/lib/cash/cash-transaction-display";
import type { CashCount } from "@/types/cash-count";
import type { CashShift } from "@/types/cash-shift";
import type { CashTransaction } from "@/types/cash-transaction";

const subscribeNever = () => () => {};

export function CashDrawerPage({
  initialTransactions,
  initialCounts,
  initialShifts,
}: {
  initialTransactions: CashTransaction[];
  initialCounts: CashCount[];
  initialShifts: CashShift[];
}) {
  const [transactions, setTransactions] = useState(initialTransactions);
  const [counts, setCounts] = useState(initialCounts);
  const [shifts, setShifts] = useState(initialShifts);
  const [shiftModal, setShiftModal] = useState<"open" | "close" | null>(null);
  const [countOpen, setCountOpen] = useState(false);
  // Philippine "today". "" on the server so the clock can't cause a hydration mismatch.
  const today = useSyncExternalStore(subscribeNever, () => todayKey(), () => "");
  const openShift = shifts.find((shift) => shift.closed_at === null) ?? null;
  const openShiftSummary = useMemo(
    () =>
      openShift
        ? computeShiftSummary(transactions, openShift.opened_at, null)
        : null,
    [transactions, openShift],
  );
  const todaySummary = useMemo(
    () => (today ? computeDaySummary(transactions, today) : null),
    [transactions, today],
  );
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [cashInOpen, setCashInOpen] = useState(false);
  const [cashOutOpen, setCashOutOpen] = useState(false);
  const [noteTarget, setNoteTarget] = useState<CashTransaction | null>(null);

  const balances = useMemo(
    () => computeCashBalances(transactions),
    [transactions],
  );

  const filteredTransactions = useMemo(
    () => filterCashTransactionsByDate(transactions, dateFrom, dateTo),
    [transactions, dateFrom, dateTo],
  );

  const hasDateFilter = Boolean(dateFrom || dateTo);

  const filterSummary =
    transactions.length === 0
      ? "No cash transactions yet."
      : filteredTransactions.length === 0
        ? "No transactions match your date range."
        : hasDateFilter
          ? `${filteredTransactions.length} of ${transactions.length} ${transactions.length === 1 ? "transaction" : "transactions"}`
          : `${transactions.length} ${transactions.length === 1 ? "transaction" : "transactions"}`;

  function handleCreated(row: CashTransaction) {
    setTransactions((current) => sortCashTransactions([row, ...current]));
    setCashInOpen(false);
    setCashOutOpen(false);
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <PageHeader
            title="Cash Drawer"
            description="Track cash drawer and vault balances"
            action={
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="w-full sm:w-auto"
                  onClick={() => setCountOpen(true)}
                >
                  <CalculatorIcon data-icon="inline-start" />
                  Count Cash
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="w-full sm:w-auto"
                  onClick={() => setCashInOpen(true)}
                >
                  <ArrowDownToLineIcon data-icon="inline-start" />
                  Cash In
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="w-full sm:w-auto"
                  onClick={() => setCashOutOpen(true)}
                >
                  <ArrowUpFromLineIcon data-icon="inline-start" />
                  Cash Out
                </Button>
              </div>
            }
          />

          <CashDrawerSummaryCards balances={balances} />

          {todaySummary ? <CashTodaySummary summary={todaySummary} /> : null}

          <CashShiftCard
            shifts={shifts}
            openSummary={openShiftSummary}
            onOpen={() => setShiftModal("open")}
            onClose={() => setShiftModal("close")}
          />

          <CashLastCountCard counts={counts} />

          <CashDrawerDateFilters
            dateFrom={dateFrom}
            dateTo={dateTo}
            onDateFromChange={setDateFrom}
            onDateToChange={setDateTo}
            summary={filterSummary}
          />

          <CashTransactionsTable
            transactions={filteredTransactions}
            totalCount={transactions.length}
            onViewNote={setNoteTarget}
          />
        </div>
      </div>

      <ManagementModal
        open={cashInOpen}
        onOpenChange={setCashInOpen}
        title="Cash In"
        description="Add cash to the drawer from a deposit or the vault."
      >
        <CashMovementForm
          mode="in"
          vaultCash={balances.vaultCash}
          onSuccess={handleCreated}
        />
      </ManagementModal>

      <ManagementModal
        open={cashOutOpen}
        onOpenChange={setCashOutOpen}
        title="Cash Out"
        description="Remove cash from the drawer as a withdrawal or to the vault."
      >
        <CashMovementForm mode="out" onSuccess={handleCreated} />
      </ManagementModal>

      <ManagementModal
        open={shiftModal !== null}
        onOpenChange={(open) => {
          if (!open) setShiftModal(null);
        }}
        title={shiftModal === "close" ? "Close Shift" : "Open Shift"}
        description={
          shiftModal === "close"
            ? "Count the drawer and close the shift."
            : "Count the drawer to start a shift."
        }
      >
        {shiftModal ? (
          <CashShiftForm
            mode={shiftModal}
            expected={balances.drawerCash}
            onSuccess={(shift) => {
              setShifts((current) =>
                [shift, ...current.filter((item) => item.id !== shift.id)].slice(0, 6),
              );
              setShiftModal(null);
            }}
          />
        ) : null}
      </ManagementModal>

      <ManagementModal
        open={countOpen}
        onOpenChange={setCountOpen}
        title="Count Cash"
        description="Count the cash in the drawer and compare it with the ledger."
      >
        <CashCountForm
          expected={balances.drawerCash}
          onSuccess={(row) => {
            setCounts((current) => [row, ...current].slice(0, 5));
            setCountOpen(false);
          }}
        />
      </ManagementModal>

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
