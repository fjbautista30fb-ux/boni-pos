"use client";

import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { PlusIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  buttonText,
  onAction,
  action,
  className,
}: {
  title: string;
  description: string;
  buttonText?: string;
  onAction?: () => void;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between lg:px-6",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {action ? (
        <div className="w-full shrink-0 sm:w-auto">{action}</div>
      ) : buttonText ? (
        <Button
          type="button"
          size="sm"
          className="w-full sm:w-auto"
          onClick={onAction}
        >
          <PlusIcon data-icon="inline-start" />
          {buttonText}
        </Button>
      ) : null}
    </div>
  );
}
