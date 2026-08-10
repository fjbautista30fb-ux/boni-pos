"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import {
  cashMovementFormSchema,
  type CashMovementCounterparty,
  type CashMovementFormValues,
} from "@/components/form/cash-movement-form-schema";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formatCashMoney } from "@/lib/cash/cash-transaction-display";
import { createCashMovement } from "@/server/cash-transaction/create-cash-movement";
import type { CashTransaction } from "@/types/cash-transaction";

function todayInputValue() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function defaultCounterparty(
  mode: "in" | "out",
  fixedCounterparty?: CashMovementCounterparty,
  location: "drawer" | "vault" = "drawer",
): CashMovementCounterparty {
  if (location === "vault") return "hand";
  if (fixedCounterparty) return fixedCounterparty;
  return mode === "in" ? "hand" : "vault";
}

function counterpartyHelper(
  mode: "in" | "out",
  counterparty: CashMovementCounterparty,
  location: "drawer" | "vault",
) {
  if (location === "vault") {
    return mode === "in"
      ? "Add personal or outside cash into the vault. Total cash increases."
      : "Remove cash from the vault to personal hand. Total cash decreases.";
  }

  if (mode === "in") {
    return counterparty === "hand"
      ? "Add personal or outside cash into the drawer. Total cash increases."
      : "Move cash from the vault into the drawer. Total cash stays the same.";
  }

  return counterparty === "hand"
    ? "Remove cash from the drawer to personal hand. Total cash decreases."
    : "Move cash from the drawer into the vault. Total cash stays the same.";
}

function notePlaceholder(
  mode: "in" | "out",
  counterparty: CashMovementCounterparty,
  location: "drawer" | "vault",
) {
  if (location === "vault") {
    return mode === "in"
      ? "e.g. Owner put cash in the safe…"
      : "e.g. Owner took cash from safe…";
  }

  if (mode === "in") {
    return counterparty === "hand"
      ? "e.g. Owner float – till short…"
      : "e.g. Change from vault…";
  }

  return counterparty === "hand"
    ? "e.g. Owner withdrew for bank deposit…"
    : "e.g. End-of-day drop to vault…";
}

function submitLabel(
  mode: "in" | "out",
  location: "drawer" | "vault",
  isSubmitting: boolean,
) {
  if (isSubmitting) return "Saving...";
  if (location === "vault") {
    return mode === "in" ? "Save Deposit" : "Save Withdrawal";
  }
  return mode === "in" ? "Save Cash In" : "Save Cash Out";
}

export function CashMovementForm({
  mode,
  onSuccess,
  fixedCounterparty,
  location = "drawer",
  vaultCash,
}: {
  mode: "in" | "out";
  onSuccess?: (row: CashTransaction) => void;
  /** When set on drawer location, hides the counterparty picker. */
  fixedCounterparty?: CashMovementCounterparty;
  /** Vault location records hand deposit/withdraw against the vault. */
  location?: "drawer" | "vault";
  /** Current vault balance — used when Cash In source is From vault. */
  vaultCash?: number;
}) {
  const isIn = mode === "in";
  const showCounterpartyPicker = location === "drawer" && !fixedCounterparty;
  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CashMovementFormValues>({
    resolver: zodResolver(cashMovementFormSchema),
    defaultValues: {
      amount: undefined,
      note: "",
      date: todayInputValue(),
      counterparty: defaultCounterparty(mode, fixedCounterparty, location),
    },
  });

  const counterparty = watch("counterparty");
  const amount = watch("amount");

  const isFromVault =
    location === "drawer" &&
    mode === "in" &&
    (fixedCounterparty ?? counterparty) === "vault";

  const vaultBalance =
    typeof vaultCash === "number" && Number.isFinite(vaultCash) ? vaultCash : 0;

  const exceedsVault =
    isFromVault &&
    typeof amount === "number" &&
    Number.isFinite(amount) &&
    amount > vaultBalance + 1e-9;

  async function onSubmit(values: CashMovementFormValues) {
    if (
      location === "drawer" &&
      mode === "in" &&
      (fixedCounterparty ?? values.counterparty) === "vault" &&
      values.amount > vaultBalance + 1e-9
    ) {
      toast.error("Could not record cash in", {
        description: "Amount exceeds vault balance.",
      });
      return;
    }

    const result = await createCashMovement({
      mode,
      amount: values.amount,
      note: values.note?.trim() ? values.note.trim() : undefined,
      date: values.date,
      counterparty:
        location === "vault"
          ? "hand"
          : (fixedCounterparty ?? values.counterparty),
      location,
    });

    if (!result.success) {
      toast.error(
        location === "vault"
          ? isIn
            ? "Could not record deposit"
            : "Could not record withdrawal"
          : isIn
            ? "Could not record cash in"
            : "Could not record cash out",
        {
          description: result.error,
        },
      );
      return;
    }

    toast.success(
      location === "vault"
        ? isIn
          ? "Deposit recorded"
          : "Withdrawal recorded"
        : isIn
          ? "Cash in recorded"
          : "Cash out recorded",
      {
        description: Number(result.data.amount).toLocaleString(undefined, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }),
      },
    );

    reset({
      amount: undefined,
      note: "",
      date: todayInputValue(),
      counterparty: defaultCounterparty(mode, fixedCounterparty, location),
    });

    onSuccess?.(result.data);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
      {showCounterpartyPicker ? (
        <div className="grid gap-2">
          <Label>{isIn ? "Source" : "Destination"}</Label>
          <Controller
            control={control}
            name="counterparty"
            render={({ field }) => (
              <ToggleGroup
                variant="outline"
                size="sm"
                spacing={0}
                className="w-full max-w-none *:flex-1"
                value={[field.value]}
                onValueChange={(values) => {
                  const next = values[0];
                  if (next === "hand" || next === "vault") {
                    field.onChange(next);
                  }
                }}
              >
                <ToggleGroupItem value="hand">
                  {isIn ? "Deposit" : "Withdraw"}
                </ToggleGroupItem>
                <ToggleGroupItem value="vault">
                  {isIn ? "From vault" : "To vault"}
                </ToggleGroupItem>
              </ToggleGroup>
            )}
          />
          <p className="text-sm text-muted-foreground">
            {counterpartyHelper(mode, counterparty, location)}
          </p>
          {errors.counterparty ? (
            <p className="text-sm text-destructive">
              {errors.counterparty.message}
            </p>
          ) : null}
        </div>
      ) : location === "vault" ? (
        <p className="text-sm text-muted-foreground">
          {counterpartyHelper(mode, "hand", location)}
        </p>
      ) : null}

      <div className="grid gap-2">
        <Label htmlFor={`cash_${mode}_${location}_amount`}>Amount</Label>
        <Input
          id={`cash_${mode}_${location}_amount`}
          type="number"
          step="0.01"
          min="0"
          max={isFromVault ? vaultBalance : undefined}
          placeholder="0.00"
          aria-invalid={Boolean(errors.amount) || exceedsVault}
          {...register("amount", { valueAsNumber: true })}
        />
        {isFromVault ? (
          <p className="text-sm text-muted-foreground">
            Vault balance: {formatCashMoney(vaultBalance)}
          </p>
        ) : null}
        {exceedsVault ? (
          <p className="text-sm text-destructive">
            Amount exceeds vault balance.
          </p>
        ) : null}
        {errors.amount ? (
          <p className="text-sm text-destructive">{errors.amount.message}</p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor={`cash_${mode}_${location}_date`}>Date</Label>
        <Input
          id={`cash_${mode}_${location}_date`}
          type="date"
          aria-invalid={Boolean(errors.date)}
          {...register("date")}
        />
        {errors.date ? (
          <p className="text-sm text-destructive">{errors.date.message}</p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor={`cash_${mode}_${location}_note`}>Note (optional)</Label>
        <Textarea
          id={`cash_${mode}_${location}_note`}
          placeholder={notePlaceholder(mode, counterparty, location)}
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
        <Button type="submit" disabled={isSubmitting || exceedsVault}>
          {submitLabel(mode, location, isSubmitting)}
        </Button>
      </DialogFooter>
    </form>
  );
}
