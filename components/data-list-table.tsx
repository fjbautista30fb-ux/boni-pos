"use client";

import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type DataListColumn<T> = {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
};

export type DataListTableProps<T extends { id: string | number }> = {
  data: T[];
  columns: DataListColumn<T>[];
  emptyMessage?: string;
  onEdit?: (row: T) => void;
  onDeactivate?: (row: T) => void;
  getDeactivateLabel?: (row: T) => string;
  isDeactivateDestructive?: (row: T) => boolean;
};

export function DataListTable<T extends { id: string | number }>({
  data,
  columns,
  emptyMessage = "No records found.",
  onEdit,
  onDeactivate,
  getDeactivateLabel = () => "Deactivate",
  isDeactivateDestructive = () => false,
}: DataListTableProps<T>) {
  const hasActions = Boolean(onEdit || onDeactivate);
  const columnCount = columns.length + (hasActions ? 1 : 0);

  return (
    <div className="px-4 lg:px-6">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead key={column.id} className={column.className}>
                {column.header}
              </TableHead>
            ))}
            {hasActions && <TableHead className="text-right">Actions</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={columnCount}
                className="h-24 text-center text-muted-foreground"
              >
                {emptyMessage}
              </TableCell>
            </TableRow>
          ) : (
            data.map((row) => (
              <TableRow key={row.id}>
                {columns.map((column) => (
                  <TableCell key={column.id} className={column.className}>
                    {column.cell(row)}
                  </TableCell>
                ))}
                {hasActions && (
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      {onEdit && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onEdit(row)}
                        >
                          Edit
                        </Button>
                      )}
                      {onDeactivate && (
                        <Button
                          variant={
                            isDeactivateDestructive(row)
                              ? "destructive"
                              : "outline"
                          }
                          size="sm"
                          onClick={() => onDeactivate(row)}
                        >
                          {getDeactivateLabel(row)}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                )}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
