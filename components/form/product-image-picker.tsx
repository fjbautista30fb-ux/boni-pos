"use client";

import { useId, useRef, type ChangeEvent } from "react";
import {
  CameraIcon,
  ImageIcon,
  PackageIcon,
  Trash2Icon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const ACCEPT = "image/jpeg,image/png,image/webp,image/*";

type ProductImagePickerProps = {
  previewUrl: string | null;
  disabled?: boolean;
  onFileSelected: (file: File) => void;
  onClear: () => void;
  /** Full form layout vs compact table cell */
  variant?: "default" | "compact";
  label?: string;
  className?: string;
};

export function ProductImagePicker({
  previewUrl,
  disabled = false,
  onFileSelected,
  onClear,
  variant = "default",
  label = "Photo (optional)",
  className,
}: ProductImagePickerProps) {
  const cameraInputId = useId();
  const fileInputId = useId();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (file) onFileSelected(file);
  }

  const hiddenInputs = (
    <>
      <input
        ref={cameraInputRef}
        id={cameraInputId}
        type="file"
        accept={ACCEPT}
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        disabled={disabled}
        onChange={handleChange}
      />
      <input
        ref={fileInputRef}
        id={fileInputId}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        tabIndex={-1}
        disabled={disabled}
        onChange={handleChange}
      />
    </>
  );

  if (variant === "compact") {
    return (
      <div className={cn("flex items-center gap-1", className)}>
        {hiddenInputs}
        <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview or Storage URL
            <img
              src={previewUrl}
              alt=""
              className="size-full object-cover"
            />
          ) : (
            <PackageIcon
              className="size-3.5 text-muted-foreground/50"
              aria-hidden
            />
          )}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon-xs"
                disabled={disabled}
                aria-label="Add photo"
              />
            }
          >
            <ImageIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              disabled={disabled}
              onClick={() => cameraInputRef.current?.click()}
            >
              <CameraIcon />
              Camera
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImageIcon />
              Choose file
            </DropdownMenuItem>
            {previewUrl ? (
              <DropdownMenuItem
                disabled={disabled}
                variant="destructive"
                onClick={onClear}
              >
                <Trash2Icon />
                Remove
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  }

  return (
    <div className={cn("grid gap-2", className)}>
      <Label>{label}</Label>
      {hiddenInputs}
      <div className="flex items-start gap-3">
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview or Storage URL
            <img
              src={previewUrl}
              alt=""
              className="size-full object-cover"
            />
          ) : (
            <PackageIcon
              className="size-6 text-muted-foreground/50"
              aria-hidden
            />
          )}
        </div>
        <div className="grid min-w-0 flex-1 gap-2">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={() => cameraInputRef.current?.click()}
            >
              <CameraIcon data-icon="inline-start" />
              Camera
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImageIcon data-icon="inline-start" />
              Choose file
            </Button>
            {previewUrl ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={onClear}
              >
                Remove
              </Button>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            Optional. JPEG, PNG, or WebP up to 5MB.
          </p>
        </div>
      </div>
    </div>
  );
}
