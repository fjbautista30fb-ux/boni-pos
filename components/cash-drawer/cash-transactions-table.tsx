"use client";

import { EyeIcon } from "lucide-react";

import { CashDirectionBadge } from "@/components/cash-drawer/cash-direction-badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CASH_TRANSACTION_TYPE_LABEL,
  formatCashDate,
  formatCashMoney,
} from "@/lib/cash/cash-transaction-display";
import type { CashTransaction } from "@/types/cash-transaction";

export function CashTransactionsTable({
  transactions,
  totalCount,
  onViewNote,
}: {
  transactions: CashTransaction[];
  totalCount: number;
  onViewNote: (row: CashTransaction) => void;
}) {
  return (
    <div className="px-4 lg:px-6">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Direction</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead className="w-12">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {transactions.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={5}
                className="py-8 text-center text-muted-foreground"
              >
                {totalCount === 0
                  ? "Cash movements will show up here."
                  : "No transactions match your date range."}
              </TableCell>
            </TableRow>
          ) : (
            transactions.map((row) => (
              <TableRow key={row.ct_id}>
                <TableCell className="whitespace-nowrap">
                  {formatCashDate(row.date)}
                </TableCell>
                <TableCell>
                  {CASH_TRANSACTION_TYPE_LABEL[row.type]}
                </TableCell>
                <TableCell>
                  <CashDirectionBadge direction={row.direction} />
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCashMoney(row.amount)}
                </TableCell>
                <TableCell>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="View note"
                    onClick={() => onViewNote(row)}
                  >
                    <EyeIcon className="size-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
