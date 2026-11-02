"use client";

import { useEffect, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { toast } from "sonner";

import {
  userCreateSchema,
  userUpdateSchema,
  type UserFormValues,
} from "@/components/form/user-form-schema";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createUser } from "@/server/users/create-user";
import { updateUser } from "@/server/users/update-user";
import type { AdminUser } from "@/types/admin-user";
import type { Store } from "@/types/store";

const roleItems = [
  { value: "seller", label: "Seller" },
  { value: "admin", label: "Admin" },
];

function toValues(user?: AdminUser | null): UserFormValues {
  return {
    email: user?.email ?? "",
    name: user?.name ?? "",
    password: "",
    role: user?.role ?? "seller",
    store_ids: user?.store_ids.map(String) ?? [],
  };
}

export function UserForm({
  user,
  stores,
  onSuccess,
}: {
  user?: AdminUser | null;
  stores: Store[];
  onSuccess?: (user: AdminUser) => void;
}) {
  const isEditing = Boolean(user);

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<UserFormValues>({
    resolver: zodResolver(
      isEditing ? userUpdateSchema : userCreateSchema,
    ) as Resolver<UserFormValues>,
    defaultValues: toValues(user),
  });

  const role = useWatch({ control, name: "role" });

  useEffect(() => {
    reset(toValues(user));
  }, [user, reset]);

  const sortedStores = useMemo(
    () =>
      [...stores].sort((a, b) =>
        a.store_name.localeCompare(b.store_name, undefined, {
          sensitivity: "base",
        }),
      ),
    [stores],
  );

  async function onSubmit(values: UserFormValues) {
    if (isEditing && user) {
      const result = await updateUser({
        id: user.id,
        name: values.name,
        role: values.role,
        store_ids: values.store_ids,
        password: values.password || undefined,
      });

      if (!result.success) {
        toast.error("Could not update user", { description: result.error });
        return;
      }

      toast.success("User updated", { description: result.data.name ?? "" });
      onSuccess?.(result.data);
      return;
    }

    const result = await createUser({
      email: values.email,
      password: values.password ?? "",
      name: values.name,
      role: values.role,
      store_ids: values.store_ids,
    });

    if (!result.success) {
      toast.error("Could not create user", { description: result.error });
      return;
    }

    toast.success("User created", { description: result.data.email ?? "" });
    onSuccess?.(result.data);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-6">
      <div className="grid gap-2">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          placeholder="e.g. Maria Santos"
          aria-invalid={Boolean(errors.name)}
          {...register("name")}
        />
        {errors.name ? (
          <p className="text-sm text-destructive">{errors.name.message}</p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="off"
          disabled={isEditing}
          aria-invalid={Boolean(errors.email)}
          {...register("email")}
        />
        {errors.email ? (
          <p className="text-sm text-destructive">{errors.email.message}</p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="password">
          {isEditing ? "New password (optional)" : "Password"}
        </Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          placeholder={isEditing ? "Leave blank to keep current" : "Min. 8 characters"}
          aria-invalid={Boolean(errors.password)}
          {...register("password")}
        />
        {errors.password ? (
          <p className="text-sm text-destructive">{errors.password.message}</p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="role">Role</Label>
        <Controller
          name="role"
          control={control}
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={(value) => {
                if (value != null) field.onChange(value);
              }}
              items={roleItems}
              modal={false}
            >
              <SelectTrigger id="role" className="w-full">
                <SelectValue placeholder="Select a role" />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {roleItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </div>

      {role === "seller" ? (
        <div className="grid gap-2">
          <Label>Stores</Label>
          <Controller
            name="store_ids"
            control={control}
            render={({ field }) => (
              <div className="grid gap-2 rounded-md border p-3">
                {sortedStores.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No stores yet. Create a store first.
                  </p>
                ) : (
                  sortedStores.map((store) => {
                    const value = String(store.id);
                    const checked = field.value.includes(value);
                    return (
                      <label
                        key={value}
                        className="flex items-center gap-2 text-sm"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(next) =>
                            field.onChange(
                              next
                                ? [...field.value, value]
                                : field.value.filter((id) => id !== value),
                            )
                          }
                        />
                        <span>{store.store_name}</span>
                        {!store.is_active ? (
                          <span className="text-xs text-muted-foreground">
                            (inactive)
                          </span>
                        ) : null}
                      </label>
                    );
                  })
                )}
              </div>
            )}
          />
          {errors.store_ids ? (
            <p className="text-sm text-destructive">
              {String(errors.store_ids.message)}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              A seller can work in every store you tick.
            </p>
          )}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Admins can see every store.
        </p>
      )}

      <DialogFooter>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? "Saving..."
            : isEditing
              ? "Update User"
              : "Create User"}
        </Button>
      </DialogFooter>
    </form>
  );
}
