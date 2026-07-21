"use client";

import { useState } from "react";
import { PlusIcon } from "lucide-react";

import { BulkProductForm } from "@/components/form/bulk-product-form";
import { BulkRestockForm } from "@/components/form/bulk-restock-form";
import { ProductForm } from "@/components/form/product-form";
import { RestockForm } from "@/components/form/restock-form";
import { ManagementModal } from "@/components/management/management-modal";
import { PageHeader } from "@/components/management/page-header";
import { ProductsTable } from "@/components/products-table";
import { StockHistoryTable } from "@/components/stock-history-table";
import { Button } from "@/components/ui/button";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/toggle-group";
import { fetchStockMovements } from "@/server/stock/fetch-stock-movements";
import type { Product } from "@/types/product";
import type { StockMovementListItem } from "@/types/stock-movement";
import type { Store } from "@/types/store";

type InventoryTab = "inventory" | "history";

const toggleItemClassName =
  "min-w-24 rounded-none px-4 text-muted-foreground shadow-none hover:bg-transparent hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm data-pressed:bg-background data-pressed:text-foreground data-pressed:shadow-sm";

export function ProductManagementPage({
  initialProducts,
  initialMovements = [],
  stores,
  lockedStoreId,
}: {
  initialProducts: Product[];
  initialMovements?: StockMovementListItem[];
  stores: Store[];
  lockedStoreId?: string | number;
}) {
  const [tab, setTab] = useState<InventoryTab>("inventory");
  const [open, setOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [restockingProduct, setRestockingProduct] = useState<Product | null>(
    null,
  );
  const [bulkRestockOpen, setBulkRestockOpen] = useState(false);
  const [bulkRestockPreselect, setBulkRestockPreselect] = useState<Product[]>(
    [],
  );
  const [bulkAddOpen, setBulkAddOpen] = useState(false);
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(
    new Set(),
  );
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [movements, setMovements] =
    useState<StockMovementListItem[]>(initialMovements);

  const isStoreLocked =
    lockedStoreId !== undefined && lockedStoreId !== "";
  const showStoreColumn = !isStoreLocked;

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setEditingProduct(null);
    }
  }

  function handleRestockOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setRestockingProduct(null);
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

  function handleRestock(product: Product) {
    setRestockingProduct(product);
  }

  function mergeProducts(updated: Product[]) {
    setProducts((current) => {
      const byId = new Map(updated.map((item) => [String(item.id), item]));
      return current.map((item) => byId.get(String(item.id)) ?? item);
    });
  }

  async function refreshMovements() {
    const result = await fetchStockMovements();
    if (result.success) {
      setMovements(result.data);
    }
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
    setRestockingProduct(null);
  }

  async function handleRestockSuccess(product: Product) {
    handleProductSaved(product);
    await refreshMovements();
  }

  function handleBulkRestockRequest(selected: Product[]) {
    setBulkRestockPreselect(selected);
    setBulkRestockOpen(true);
  }

  async function handleBulkRestockSuccess(updated: Product[]) {
    mergeProducts(updated);
    setBulkRestockOpen(false);
    setBulkRestockPreselect([]);
    setSelectedProductIds(new Set());
    await refreshMovements();
  }

  function handleBulkAddSuccess(created: Product[]) {
    setProducts((current) => [...created, ...current]);
    setBulkAddOpen(false);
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
            description={
              tab === "inventory"
                ? "Manage stock levels and product details"
                : "Review stock in and out over time"
            }
            action={
              tab === "inventory" ? (
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full sm:w-auto"
                    onClick={() => setBulkAddOpen(true)}
                  >
                    Bulk Add
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="w-full sm:w-auto"
                    onClick={handleAdd}
                  >
                    <PlusIcon data-icon="inline-start" />
                    Add Product
                  </Button>
                </div>
              ) : undefined
            }
          />

          <div className="flex flex-col gap-4 px-4 lg:px-6">
            <ToggleGroup
              value={[tab]}
              onValueChange={(values) => {
                const next = values[0];
                if (next === "inventory" || next === "history") setTab(next);
              }}
              spacing={0}
              size="sm"
              aria-label="Inventory views"
              className="gap-0 rounded-none bg-muted p-1"
            >
              <ToggleGroupItem
                value="inventory"
                className={toggleItemClassName}
              >
                Inventory
              </ToggleGroupItem>
              <ToggleGroupItem value="history" className={toggleItemClassName}>
                Stock history
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          {tab === "inventory" ? (
            <ProductsTable
              products={products}
              stores={stores}
              onEdit={handleEdit}
              onRestock={handleRestock}
              onProductDeleted={handleProductDeleted}
              selectedIds={selectedProductIds}
              onSelectedIdsChange={setSelectedProductIds}
              onBulkRestock={handleBulkRestockRequest}
            />
          ) : (
            <StockHistoryTable
              movements={movements}
              stores={stores}
              showStore={showStoreColumn}
            />
          )}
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

      <ManagementModal
        open={Boolean(restockingProduct)}
        onOpenChange={handleRestockOpenChange}
        title="Restock"
        description="Add stock to this product from a purchase or delivery."
      >
        {restockingProduct ? (
          <RestockForm
            key={restockingProduct.id}
            product={restockingProduct}
            onSuccess={handleRestockSuccess}
          />
        ) : null}
      </ManagementModal>

      <ManagementModal
        open={bulkRestockOpen}
        onOpenChange={setBulkRestockOpen}
        title="Bulk Restock"
        description="Enter cost, price, and quantity for the selected products."
        contentClassName="sm:max-w-2xl"
      >
        <BulkRestockForm
          products={bulkRestockPreselect}
          onSuccess={handleBulkRestockSuccess}
        />
      </ManagementModal>

      <ManagementModal
        open={bulkAddOpen}
        onOpenChange={setBulkAddOpen}
        title="Bulk Add Products"
        description="Enter multiple products in a table and save them all at once."
        contentClassName="sm:max-w-5xl"
      >
        <BulkProductForm
          stores={stores}
          lockedStoreId={lockedStoreId}
          onSuccess={handleBulkAddSuccess}
        />
      </ManagementModal>
    </div>
  );
}
