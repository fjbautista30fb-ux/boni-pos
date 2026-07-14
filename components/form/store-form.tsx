"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import {
  storeFormSchema,
  type StoreFormValues,
} from "@/components/form/store-form-schema";
import { ConfirmDialog } from "@/components/management/confirm-dialog";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createStore } from "@/server/stores/create-store";
import { updateStore } from "@/server/stores/update-store";
import type { Store } from "@/types/store";

export function StoreForm({
  store,
  onSuccess,
}: {
  store?: Store | null;
  onSuccess?: (store: Store) => void;
}) {
  const isEditing = Boolean(store);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingValues, setPendingValues] = useState<StoreFormValues | null>(
    null,
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<StoreFormValues>({
    resolver: zodResolver(storeFormSchema),
    defaultValues: {
      store_name: store?.store_name ?? "",
    },
  });

  useEffect(() => {
    reset({
      store_name: store?.store_name ?? "",
    });
  }, [store, reset]);

  async function onSubmit(values: StoreFormValues) {
    if (isEditing && store) {
      setPendingValues(values);
      setConfirmOpen(true);
      return;
    }

    await createStoreSubmit(values);
  }

  async function createStoreSubmit(values: StoreFormValues) {
    const result = await createStore(values);

    if (!result.success) {
      toast.error("Could not create store", {
        description: result.error,
      });
      return;
    }

    toast.success("Store created", {
      description: result.data.store_name,
    });
    reset({ store_name: "" });
    onSuccess?.(result.data);
  }

  async function confirmUpdate() {
    if (!store || !pendingValues) return;

    const result = await updateStore({
      id: store.id,
      store_name: pendingValues.store_name,
    });

    if (!result.success) {
      toast.error("Could not update store", {
        description: result.error,
      });
      return;
    }

    toast.success("Store updated", {
      description: result.data.store_name,
    });
    setPendingValues(null);
    onSuccess?.(result.data);
  }

  return (
    <>
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-6">
        <div className="grid gap-2">
          <Label htmlFor="store_name">Store name</Label>
          <Input
            id="store_name"
            placeholder="e.g. Aling Nena Sari-Sari"
            aria-invalid={Boolean(errors.store_name)}
            {...register("store_name")}
          />
          {errors.store_name ? (
            <p className="text-sm text-destructive">
              {errors.store_name.message}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting
              ? "Saving..."
              : isEditing
                ? "Update Store"
                : "Save Store"}
          </Button>
        </DialogFooter>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          setConfirmOpen(open);
          if (!open) setPendingValues(null);
        }}
        title="Save store changes?"
        description={`Update this store to "${pendingValues?.store_name ?? store?.store_name ?? ""}"?`}
        confirmLabel="Save changes"
        onConfirm={confirmUpdate}
      />
    </>
  );
}
