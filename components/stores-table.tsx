"use client";

import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/management/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import {
  DataListTable,
  type DataListColumn,
} from "@/components/data-list-table";
import { toggleStoreActive } from "@/server/stores/toggle-store-active";
import type { Store } from "@/types/store";

const columns: DataListColumn<Store>[] = [
  {
    id: "id",
    header: "ID",
    cell: (row) => row.id,
  },
  {
    id: "store_name",
    header: "Store Name",
    cell: (row) => row.store_name,
  },
  {
    id: "is_active",
    header: "Status",
    cell: (row) => (
      <Badge
        variant={row.is_active ? "default" : "secondary"}
        className={
          row.is_active
            ? "rounded-none border border-transparent bg-emerald-600 px-2.5 py-1 text-white"
            : "rounded-none border border-transparent bg-muted px-2.5 py-1 text-muted-foreground"
        }
      >
        {row.is_active ? "Active" : "Inactive"}
      </Badge>
    ),
  },
];

export function StoresTable({
  stores,
  onEdit,
  onStoreUpdated,
}: {
  stores: Store[];
  onEdit?: (store: Store) => void;
  onStoreUpdated?: (store: Store) => void;
}) {
  const [pendingId, setPendingId] = useState<Store["id"] | null>(null);
  const [storeToToggle, setStoreToToggle] = useState<Store | null>(null);

  async function confirmToggleActive() {
    if (!storeToToggle) return;

    const row = storeToToggle;
    setPendingId(row.id);

    const result = await toggleStoreActive({
      id: row.id,
      is_active: !row.is_active,
    });

    setPendingId(null);

    if (!result.success) {
      toast.error(
        row.is_active
          ? "Could not deactivate store"
          : "Could not activate store",
        { description: result.error },
      );
      return;
    }

    toast.success(
      result.data.is_active ? "Store activated" : "Store deactivated",
      { description: result.data.store_name },
    );
    onStoreUpdated?.(result.data);
  }

  return (
    <>
      <DataListTable
        data={stores}
        columns={columns}
        emptyMessage="No stores found."
        onEdit={onEdit}
        onDeactivate={setStoreToToggle}
        getDeactivateLabel={(row) =>
          pendingId === row.id
            ? "Saving..."
            : row.is_active
              ? "Deactivate"
              : "Activate"
        }
        isDeactivateDestructive={(row) => row.is_active}
      />

      <ConfirmDialog
        open={Boolean(storeToToggle)}
        onOpenChange={(open) => {
          if (!open) setStoreToToggle(null);
        }}
        title={
          storeToToggle?.is_active ? "Deactivate store?" : "Activate store?"
        }
        description={
          storeToToggle?.is_active
            ? `Deactivate "${storeToToggle.store_name}"? It will no longer appear as active.`
            : `Activate "${storeToToggle?.store_name ?? ""}"? It will be marked as active again.`
        }
        confirmLabel={storeToToggle?.is_active ? "Deactivate" : "Activate"}
        destructive={Boolean(storeToToggle?.is_active)}
        onConfirm={confirmToggleActive}
      />
    </>
  );
}
