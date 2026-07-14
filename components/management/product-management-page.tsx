"use client";

import { useState } from "react";

import { ProductForm } from "@/components/form/product-form";
import { ManagementModal } from "@/components/management/management-modal";
import { PageHeader } from "@/components/management/page-header";
import { ProductsTable } from "@/components/products-table";
import type { Product } from "@/types/product";
import type { Store } from "@/types/store";

export function ProductManagementPage({
  initialProducts,
  stores,
  lockedStoreId,
}: {
  initialProducts: Product[];
  stores: Store[];
  lockedStoreId?: string | number;
}) {
  const [open, setOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [products, setProducts] = useState<Product[]>(initialProducts);

  const isStoreLocked =
    lockedStoreId !== undefined && lockedStoreId !== "";

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setEditingProduct(null);
    }
  }

  function handleAdd() {
    setEditingProduct(null);
    setOpen(true);
  }

  function handleEdit(product: Product) {
    setEditingProduct(product);
    setOpen(true);
  }

  function handleProductSaved(product: Product) {
    setProducts((current) => {
      const exists = current.some((item) => item.id === product.id);
      if (exists) {
        return current.map((item) =>
          item.id === product.id ? product : item,
        );
      }
      return [product, ...current];
    });
    handleOpenChange(false);
  }

  function handleProductDeleted(id: Product["id"]) {
    setProducts((current) => current.filter((item) => item.id !== id));
  }

  const isEditing = Boolean(editingProduct);

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <PageHeader
            title="Inventory"
            description="Manage stock levels and product details"
            buttonText="Add Product"
            onAction={handleAdd}
          />
          <ProductsTable
            products={products}
            stores={stores}
            onEdit={handleEdit}
            onProductDeleted={handleProductDeleted}
          />
        </div>
      </div>

      <ManagementModal
        open={open}
        onOpenChange={handleOpenChange}
        title={isEditing ? "Edit Product" : "Add Product"}
        description={
          isEditing
            ? "Update product details."
            : !isStoreLocked && stores.length === 0
              ? "Create a store first before adding products."
              : "Enter product details to continue."
        }
      >
        <ProductForm
          key={editingProduct?.id ?? "create"}
          product={editingProduct}
          stores={stores}
          lockedStoreId={lockedStoreId}
          onSuccess={handleProductSaved}
        />
      </ManagementModal>
    </div>
  );
}
