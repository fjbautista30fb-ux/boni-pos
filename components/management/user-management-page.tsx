"use client";

import { useState } from "react";

import { UserForm } from "@/components/form/user-form";
import { ManagementModal } from "@/components/management/management-modal";
import { PageHeader } from "@/components/management/page-header";
import { SignupRequests } from "@/components/signup-requests";
import { UsersTable } from "@/components/users-table";
import type { AdminUser } from "@/types/admin-user";
import type { Store } from "@/types/store";

export function UserManagementPage({
  initialUsers,
  stores,
  currentUserId,
}: {
  initialUsers: AdminUser[];
  stores: Store[];
  currentUserId: string;
}) {
  const [open, setOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [users, setUsers] = useState<AdminUser[]>(initialUsers);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setEditingUser(null);
    }
  }

  function handleAdd() {
    setEditingUser(null);
    setOpen(true);
  }

  function handleEdit(user: AdminUser) {
    setEditingUser(user);
    setOpen(true);
  }

  function handleUserSaved(user: AdminUser) {
    setUsers((current) => {
      const exists = current.some((item) => item.id === user.id);
      if (exists) {
        return current.map((item) => (item.id === user.id ? user : item));
      }
      return [user, ...current];
    });
    handleOpenChange(false);
  }

  function handleUserUpdated(user: AdminUser) {
    setUsers((current) =>
      current.map((item) => (item.id === user.id ? user : item)),
    );
  }

  // Unconfirmed signups stay hidden: the email was never verified.
  const requests = users.filter(
    (user) => user.status !== "approved" && user.email_confirmed,
  );
  const members = users.filter((user) => user.status === "approved");

  const isEditing = Boolean(editingUser);

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <PageHeader
            title="Users"
            description="Manage sellers, admins, and the stores they can access"
            buttonText="Add User"
            onAction={handleAdd}
          />
          <SignupRequests
            requests={requests}
            onUserUpdated={handleUserUpdated}
          />
          <UsersTable
            users={members}
            stores={stores}
            currentUserId={currentUserId}
            onEdit={handleEdit}
            onUserUpdated={handleUserUpdated}
          />
        </div>
      </div>

      <ManagementModal
        open={open}
        onOpenChange={handleOpenChange}
        title={isEditing ? "Edit User" : "Add User"}
        description={
          isEditing
            ? "Update the user's name, role, stores, or password."
            : "Create a login and choose which stores they can access."
        }
      >
        <UserForm
          key={editingUser?.id ?? "create"}
          user={editingUser}
          stores={stores}
          onSuccess={handleUserSaved}
        />
      </ManagementModal>
    </div>
  );
}
