"use client";

import { useState } from "react";

import { StoreForm } from "@/components/form/store-form";
import { ManagementModal } from "@/components/management/management-modal";
import { PageHeader } from "@/components/management/page-header";
import { StoresTable } from "@/components/stores-table";
import type { Store } from "@/types/store";

export function StoreManagementPage({
  initialStores,
}: {
  initialStores: Store[];
}) {
  const [open, setOpen] = useState(false);
  const [editingStore, setEditingStore] = useState<Store | null>(null);
  const [stores, setStores] = useState<Store[]>(initialStores);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setEditingStore(null);
    }
  }

  function handleAdd() {
    setEditingStore(null);
    setOpen(true);
  }

  function handleEdit(store: Store) {
    setEditingStore(store);
    setOpen(true);
  }

  function handleStoreSaved(store: Store) {
    setStores((current) => {
      const exists = current.some((item) => item.id === store.id);
      if (exists) {
        return current.map((item) => (item.id === store.id ? store : item));
      }
      return [store, ...current];
    });
    handleOpenChange(false);
  }

  function handleStoreUpdated(store: Store) {
    setStores((current) =>
      current.map((item) => (item.id === store.id ? store : item)),
    );
  }

  const isEditing = Boolean(editingStore);

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <PageHeader
            title="Stores"
            description="Manage store list"
            buttonText="Add Store"
            onAction={handleAdd}
          />
          <StoresTable
            stores={stores}
            onEdit={handleEdit}
            onStoreUpdated={handleStoreUpdated}
          />
        </div>
      </div>

      <ManagementModal
        open={open}
        onOpenChange={handleOpenChange}
        title={isEditing ? "Edit Store" : "Add Store"}
        description={
          isEditing
            ? "Update the store name."
            : "Enter a store name to continue."
        }
      >
        <StoreForm
          key={editingStore?.id ?? "create"}
          store={editingStore}
          onSuccess={handleStoreSaved}
        />
      </ManagementModal>
    </div>
  );
}
