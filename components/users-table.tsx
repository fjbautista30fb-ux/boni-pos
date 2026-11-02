"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";

import {
  DataListTable,
  type DataListColumn,
} from "@/components/data-list-table";
import { ConfirmDialog } from "@/components/management/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { toggleUserActive } from "@/server/users/toggle-user-active";
import type { AdminUser } from "@/types/admin-user";
import type { Store } from "@/types/store";

export function UsersTable({
  users,
  stores,
  currentUserId,
  onEdit,
  onUserUpdated,
}: {
  users: AdminUser[];
  stores: Store[];
  currentUserId: string;
  onEdit?: (user: AdminUser) => void;
  onUserUpdated?: (user: AdminUser) => void;
}) {
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [userToToggle, setUserToToggle] = useState<AdminUser | null>(null);

  const storeNames = useMemo(
    () => new Map(stores.map((store) => [String(store.id), store.store_name])),
    [stores],
  );

  const columns: DataListColumn<AdminUser>[] = [
    {
      id: "name",
      header: "Name",
      cell: (row) => (
        <div className="flex flex-col">
          <span>{row.name ?? "—"}</span>
          <span className="text-xs text-muted-foreground">
            {row.email ?? "—"}
          </span>
        </div>
      ),
    },
    {
      id: "role",
      header: "Role",
      cell: (row) => (
        <Badge variant={row.role === "admin" ? "default" : "secondary"}>
          {row.role === "admin" ? "Admin" : "Seller"}
        </Badge>
      ),
    },
    {
      id: "stores",
      header: "Stores",
      cell: (row) =>
        row.role === "admin"
          ? "All stores"
          : row.store_ids.length === 0
            ? "—"
            : row.store_ids
                .map((id) => storeNames.get(String(id)) ?? `#${id}`)
                .join(", "),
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

  async function confirmToggleActive() {
    if (!userToToggle) return;

    const row = userToToggle;
    setPendingId(row.id);

    const result = await toggleUserActive({
      id: row.id,
      is_active: !row.is_active,
    });

    setPendingId(null);

    if (!result.success) {
      toast.error(
        row.is_active ? "Could not deactivate user" : "Could not activate user",
        { description: result.error },
      );
      return;
    }

    toast.success(
      result.data.is_active ? "User activated" : "User deactivated",
      { description: result.data.name ?? result.data.email ?? "" },
    );
    onUserUpdated?.(result.data);
  }

  return (
    <>
      <DataListTable
        data={users}
        columns={columns}
        emptyMessage="No users found."
        onEdit={onEdit}
        onDeactivate={(row) => {
          if (row.id === currentUserId) {
            toast.error("You cannot deactivate your own account");
            return;
          }
          setUserToToggle(row);
        }}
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
        open={Boolean(userToToggle)}
        onOpenChange={(open) => {
          if (!open) setUserToToggle(null);
        }}
        title={userToToggle?.is_active ? "Deactivate user?" : "Activate user?"}
        description={
          userToToggle?.is_active
            ? `Deactivate "${userToToggle.name ?? userToToggle.email}"? They will no longer be able to use the app.`
            : `Activate "${userToToggle?.name ?? userToToggle?.email ?? ""}"? They will be able to log in again.`
        }
        confirmLabel={userToToggle?.is_active ? "Deactivate" : "Activate"}
        destructive={Boolean(userToToggle?.is_active)}
        onConfirm={confirmToggleActive}
      />
    </>
  );
}
