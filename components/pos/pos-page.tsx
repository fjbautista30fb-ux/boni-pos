"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { PageHeader } from "@/components/management/page-header";
import {
  type CartLine,
  cartTotal,
  PosCartPanel,
} from "@/components/pos/cart-panel";
import { PosCheckoutModal } from "@/components/pos/checkout-modal";
import { PosMobileCart } from "@/components/pos/mobile-cart";
import { PosProductList } from "@/components/pos/product-list";
import {
  buildReceiptStatus,
  type ReceiptData,
  PosReceiptModal,
} from "@/components/pos/receipt-modal";
import { PosSalesList } from "@/components/pos/sales-list";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/toggle-group";
import {
  fetchStoreProducts,
  productsQueryKey,
} from "@/lib/queries/products";
import {
  fetchStoreTransactions,
  transactionsQueryKey,
} from "@/lib/queries/transactions";
import { createSale } from "@/server/transactions/create-sale";
import type { Customer } from "@/types/customer";
import type { Product } from "@/types/product";
import type { PaymentMode, TransactionWithItems } from "@/types/transaction";

type PosTab = "pos" | "sales";

export function PosPage({
  storeId,
  initialProducts,
  initialTransactions,
  initialCustomers,
}: {
  storeId: string | number;
  initialProducts: Product[];
  initialTransactions: TransactionWithItems[];
  initialCustomers: Customer[];
}) {
  const queryClient = useQueryClient();
  const { data: products = initialProducts } = useQuery({
    queryKey: productsQueryKey(storeId),
    queryFn: () => fetchStoreProducts(storeId),
    initialData: initialProducts,
  });

  const {
    data: transactions = initialTransactions,
    isLoading: transactionsLoading,
    isFetching: transactionsFetching,
  } = useQuery({
    queryKey: transactionsQueryKey(storeId),
    queryFn: () => fetchStoreTransactions(storeId),
    initialData: initialTransactions,
  });

  const [tab, setTab] = useState<PosTab>("pos");
  const [lines, setLines] = useState<CartLine[]>([]);
  const [note, setNote] = useState("");
  const [customerId, setCustomerId] = useState<string | number | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const selectedCustomer =
    customerId == null
      ? null
      : (initialCustomers.find(
          (customer) => String(customer.id) === String(customerId),
        ) ?? null);

  function getLatestProduct(productId: Product["id"]) {
    return products.find((product) => product.id === productId);
  }

  function addProduct(product: Product) {
    const latest = getLatestProduct(product.id) ?? product;
    if (latest.stock_qty <= 0) return;

    setLines((prev) => {
      const existing = prev.find((line) => line.product.id === latest.id);
      if (existing) {
        if (existing.qty >= latest.stock_qty) return prev;
        return prev.map((line) =>
          line.product.id === latest.id
            ? { ...line, product: latest, qty: line.qty + 1 }
            : line,
        );
      }
      return [...prev, { product: latest, qty: 1 }];
    });
  }

  function increment(productId: Product["id"]) {
    const latest = getLatestProduct(productId);
    setLines((prev) =>
      prev.map((line) => {
        if (line.product.id !== productId) return line;
        const stockQty = latest?.stock_qty ?? line.product.stock_qty;
        if (line.qty >= stockQty) return line;
        return {
          ...line,
          product: latest ?? line.product,
          qty: line.qty + 1,
        };
      }),
    );
  }

  function decrement(productId: Product["id"]) {
    setLines((prev) =>
      prev
        .map((line) =>
          line.product.id === productId
            ? { ...line, qty: line.qty - 1 }
            : line,
        )
        .filter((line) => line.qty > 0),
    );
  }

  function remove(productId: Product["id"]) {
    setLines((prev) => prev.filter((line) => line.product.id !== productId));
  }

  function openCheckout() {
    if (lines.length === 0) return;
    setCheckoutOpen(true);
  }

  async function saveSale(payload: {
    amountPaid: number;
    paymentMode: PaymentMode;
  }) {
    setSaving(true);

    const snapshotLines = lines;
    const snapshotNote = note;
    const total = cartTotal(snapshotLines);

    const result = await createSale({
      storeId,
      amountPaid: payload.amountPaid,
      paymentMode: payload.paymentMode,
      customerId,
      items: snapshotLines.map((line) => ({
        productId: line.product.id,
        quantity: line.qty,
        price: line.product.price,
      })),
    });

    setSaving(false);

    if (!result.success) {
      toast.error("Could not save sale", {
        description: result.error,
      });
      return;
    }

    setReceipt({
      transactionId: result.data.id,
      lines: snapshotLines.map((line) => ({
        name: line.product.name,
        qty: line.qty,
        price: line.product.price,
      })),
      note: snapshotNote,
      total,
      amountPaid: payload.amountPaid,
      paymentMode: payload.paymentMode,
      paymentStatus: buildReceiptStatus(payload.amountPaid, total),
      createdAt: new Date(),
    });

    setLines([]);
    setNote("");
    setCustomerId(null);
    setCheckoutOpen(false);
    setReceiptOpen(true);

    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: productsQueryKey(storeId),
      }),
      queryClient.invalidateQueries({
        queryKey: transactionsQueryKey(storeId),
      }),
    ]);
  }

  const showPosChrome = tab === "pos";

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <PageHeader
            title="Point of Sale"
            description="Build a sale from your store inventory"
          />

          <div className="flex flex-col gap-4 px-4 lg:px-6">
            <ToggleGroup
              value={[tab]}
              onValueChange={(values) => {
                const next = values[0];
                if (next === "pos" || next === "sales") setTab(next);
              }}
              spacing={0}
              size="sm"
              aria-label="POS views"
              className="gap-0 rounded-none bg-muted p-1"
            >
              <ToggleGroupItem
                value="pos"
                className="min-w-24 rounded-none px-4 text-muted-foreground shadow-none hover:bg-transparent hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm data-pressed:bg-background data-pressed:text-foreground data-pressed:shadow-sm"
              >
                POS
              </ToggleGroupItem>
              <ToggleGroupItem
                value="sales"
                className="min-w-24 rounded-none px-4 text-muted-foreground shadow-none hover:bg-transparent hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm data-pressed:bg-background data-pressed:text-foreground data-pressed:shadow-sm"
              >
                Sales
              </ToggleGroupItem>
            </ToggleGroup>

            {tab === "pos" ? (
              <div className="grid gap-4 md:grid-cols-3 md:gap-6">
                <div className="min-w-0 pb-28 md:col-span-2 md:pb-0">
                  <PosProductList
                    products={products}
                    onAddProduct={addProduct}
                  />
                </div>

                <div className="hidden md:col-span-1 md:block">
                  <PosCartPanel
                    lines={lines}
                    onIncrement={increment}
                    onDecrement={decrement}
                    onRemove={remove}
                    note={note}
                    onNoteChange={setNote}
                    customers={initialCustomers}
                    customerId={customerId}
                    onCustomerIdChange={setCustomerId}
                    onCheckout={openCheckout}
                    className="sticky top-4 min-h-72 max-h-[calc(100dvh-8rem)]"
                  />
                </div>
              </div>
            ) : (
              <PosSalesList
                sales={transactions}
                storeId={storeId}
                isLoading={
                  transactionsLoading ||
                  (transactionsFetching && transactions.length === 0)
                }
              />
            )}
          </div>
        </div>
      </div>

      {showPosChrome ? (
        <PosMobileCart
          lines={lines}
          onIncrement={increment}
          onDecrement={decrement}
          onRemove={remove}
          note={note}
          onNoteChange={setNote}
          customers={initialCustomers}
          customerId={customerId}
          onCustomerIdChange={setCustomerId}
          onCheckout={openCheckout}
        />
      ) : null}

      <PosCheckoutModal
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        lines={lines}
        note={note}
        customerName={selectedCustomer?.name ?? null}
        hasCustomer={customerId != null}
        saving={saving}
        onSave={saveSale}
      />

      <PosReceiptModal
        open={receiptOpen}
        onOpenChange={setReceiptOpen}
        receipt={receipt}
      />
    </div>
  );
}
