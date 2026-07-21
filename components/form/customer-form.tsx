"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import {
  customerFormSchema,
  type CustomerFormValues,
} from "@/components/form/customer-form-schema";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createCustomer } from "@/server/customers/create-customer";
import { updateCustomer } from "@/server/customers/update-customer";
import type { Customer } from "@/types/customer";

export function CustomerForm({
  customer,
  onSuccess,
}: {
  customer?: Customer | null;
  onSuccess?: (customer: Customer) => void;
}) {
  const isEditing = Boolean(customer);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: {
      name: customer?.name ?? "",
      phone: customer?.phone ?? "",
      note: customer?.note ?? "",
    },
  });

  useEffect(() => {
    reset({
      name: customer?.name ?? "",
      phone: customer?.phone ?? "",
      note: customer?.note ?? "",
    });
  }, [customer, reset]);

  async function onSubmit(values: CustomerFormValues) {
    const payload = {
      name: values.name,
      phone: values.phone?.trim() ? values.phone.trim() : undefined,
      note: values.note?.trim() ? values.note.trim() : undefined,
    };

    const result = isEditing && customer
      ? await updateCustomer({ id: customer.id, ...payload })
      : await createCustomer(payload);

    if (!result.success) {
      toast.error(
        isEditing ? "Could not update customer" : "Could not create customer",
        { description: result.error },
      );
      return;
    }

    toast.success(isEditing ? "Customer updated" : "Customer created", {
      description: result.data.name,
    });

    if (!isEditing) {
      reset({ name: "", phone: "", note: "" });
    }

    onSuccess?.(result.data);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="customer_name">Name</Label>
        <Input
          id="customer_name"
          placeholder="e.g. Juan Dela Cruz"
          aria-invalid={Boolean(errors.name)}
          {...register("name")}
        />
        {errors.name ? (
          <p className="text-sm text-destructive">{errors.name.message}</p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="customer_phone">Phone (optional)</Label>
        <Input
          id="customer_phone"
          placeholder="e.g. 09xxxxxxxxx"
          aria-invalid={Boolean(errors.phone)}
          {...register("phone")}
        />
        {errors.phone ? (
          <p className="text-sm text-destructive">{errors.phone.message}</p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="customer_note">Note (optional)</Label>
        <Textarea
          id="customer_note"
          placeholder="Optional note…"
          rows={2}
          className="min-h-16 resize-none"
          aria-invalid={Boolean(errors.note)}
          {...register("note")}
        />
        {errors.note ? (
          <p className="text-sm text-destructive">{errors.note.message}</p>
        ) : null}
      </div>

      <DialogFooter>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? "Saving..."
            : isEditing
              ? "Update Customer"
              : "Save Customer"}
        </Button>
      </DialogFooter>
    </form>
  );
}
