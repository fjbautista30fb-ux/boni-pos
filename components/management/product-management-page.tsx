"use client";

import { useState } from "react";
import {
  ChevronDownIcon,
  FileSpreadsheetIcon,
  ListPlusIcon,
  PlusIcon,
} from "lucide-react";

import { BulkProductForm } from "@/components/form/bulk-product-form";
import { CategoryForm } from "@/components/form/category-form";
import { ImportProductsCsvForm } from "@/components/form/import-products-csv-form";
import { ProductForm } from "@/components/form/product-form";
import { CategoryFilterChips } from "@/components/inventory/category-filter-chips";
import {
  CategoryRail,
  type CategorySelection,
} from "@/components/inventory/category-rail";
import { InventorySummaryCards } from "@/components/inventory/inventory-summary-cards";
import { ManagementModal } from "@/components/management/management-modal";
import { PageHeader } from "@/components/management/page-header";
import { ProductsTable } from "@/components/products-table";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Category } from "@/types/category";
import type { Product } from "@/types/product";
import type { Store } from "@/types/store";

export function ProductManagementPage({
  initialProducts,
  initialCategories = [],
  stores,
  lockedStoreId,
  readOnly = false,
}: {
  initialProducts: Product[];
  initialCategories?: Category[];
  stores: Store[];
  lockedStoreId?: string | number;
  /** Browse only: no add / edit / remove controls (used by admin). */
  readOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [bulkAddOpen, setBulkAddOpen] = useState(false);
  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(
    new Set(),
  );
  const [selectedCategoryId, setSelectedCategoryId] =
    useState<CategorySelection>("all");
  const [categoryAddOpen, setCategoryAddOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [categories, setCategories] = useState<Category[]>(initialCategories);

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

  function handleBulkAddSuccess(created: Product[]) {
    setProducts((current) => [...created, ...current]);
    setBulkAddOpen(false);
    setCsvImportOpen(false);
  }

  function handleProductsDeactivated(ids: (string | number)[]) {
    const idSet = new Set(ids.map(String));
    setProducts((current) =>
      current.filter((item) => !idSet.has(String(item.id))),
    );
    setSelectedProductIds(new Set());
  }

  function handleCategorySaved(category: Category) {
    setCategories((current) => {
      const next = [...current, category];
      next.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
      return next;
    });
    setCategoryAddOpen(false);
    setSelectedCategoryId(String(category.id));
  }

  const isEditing = Boolean(editingProduct);

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <PageHeader
            title="Products"
            description={
              readOnly
                ? "Browse products and stock levels"
                : "Manage stock levels and product details"
            }
            action={
              readOnly ? undefined : (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      size="sm"
                      className="w-full sm:w-auto"
                    />
                  }
                >
                  <PlusIcon data-icon="inline-start" />
                  Add Product
                  <ChevronDownIcon data-icon="inline-end" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-48">
                  <DropdownMenuItem
                    onClick={() => {
                      handleAdd();
                    }}
                  >
                    <PlusIcon />
                    Add single
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      setBulkAddOpen(true);
                    }}
                  >
                    <ListPlusIcon />
                    Add multiple
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      setCsvImportOpen(true);
                    }}
                  >
                    <FileSpreadsheetIcon />
                    Import CSV
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              )
            }
          />

          <div className="px-4 lg:px-6">
            <InventorySummaryCards products={products} />
          </div>

          <div className="flex flex-col gap-2 px-4 lg:gap-3 lg:px-6">
            <CategoryFilterChips
              className="md:hidden"
              categories={categories}
              value={selectedCategoryId}
              onChange={setSelectedCategoryId}
              onAdd={readOnly ? undefined : () => setCategoryAddOpen(true)}
            />
            <div className="flex gap-2 lg:gap-3">
              <CategoryRail
                className="hidden md:flex"
                categories={categories}
                value={selectedCategoryId}
                onChange={setSelectedCategoryId}
                onAdd={readOnly ? undefined : () => setCategoryAddOpen(true)}
              />
              <div className="min-w-0 flex-1">
                <ProductsTable
                  products={products}
                  stores={stores}
                  categoryFilter={selectedCategoryId}
                  onEdit={readOnly ? undefined : handleEdit}
                  onProductsDeactivated={
                    readOnly ? undefined : handleProductsDeactivated
                  }
                  selectedIds={readOnly ? undefined : selectedProductIds}
                  onSelectedIdsChange={
                    readOnly ? undefined : setSelectedProductIds
                  }
                  className="px-0 lg:px-0"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {readOnly ? null : (
      <>
      <ManagementModal
        open={categoryAddOpen}
        onOpenChange={setCategoryAddOpen}
        title="Add Category"
        description={
          !isStoreLocked && stores.length === 0
            ? "Create a store first before adding categories."
            : "Create a category to organize products."
        }
      >
        <CategoryForm
          key={categoryAddOpen ? "open" : "closed"}
          stores={stores}
          lockedStoreId={lockedStoreId}
          onSuccess={handleCategorySaved}
        />
      </ManagementModal>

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
          categories={categories}
          lockedStoreId={lockedStoreId}
          onSuccess={handleProductSaved}
          onDeactivated={(id) => {
            handleProductsDeactivated([id]);
            handleOpenChange(false);
          }}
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
          categories={categories}
          lockedStoreId={lockedStoreId}
          onSuccess={handleBulkAddSuccess}
        />
      </ManagementModal>

      <ManagementModal
        open={csvImportOpen}
        onOpenChange={setCsvImportOpen}
        title="Import CSV"
        description="Upload a CSV to add multiple products at once."
      >
        <ImportProductsCsvForm
          key={csvImportOpen ? "open" : "closed"}
          stores={stores}
          categories={categories}
          lockedStoreId={lockedStoreId}
          onSuccess={handleBulkAddSuccess}
        />
      </ManagementModal>
      </>
      )}
    </div>
  );
}
