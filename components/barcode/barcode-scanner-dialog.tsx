"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** Ignore the same code seen again within this window (the camera sees it every frame). */
const REPEAT_WINDOW_MS = 2500;

const NO_CAMERA_API =
  "This browser can't use the camera here. Camera scanning needs https or localhost.";

/**
 * Camera barcode scanner. Keeps scanning until closed and calls `onDetect`
 * once per scan. Needs a camera and a secure page (https or localhost).
 */
export function BarcodeScannerDialog({
  open,
  onOpenChange,
  onDetect,
  title = "Scan barcode",
  description = "Point the camera at a product barcode.",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDetect: (code: string) => void;
  title?: string;
  description?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {/* Mounted only while the dialog is open, so the camera starts and stops with it. */}
        {open ? <ScannerView onDetect={onDetect} /> : null}

        <DialogFooter>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ScannerView({ onDetect }: { onDetect: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onDetectRef = useRef(onDetect);
  const [error, setError] = useState<string | null>(() =>
    typeof navigator !== "undefined" && !navigator.mediaDevices?.getUserMedia
      ? NO_CAMERA_API
      : null,
  );
  const [starting, setStarting] = useState(error === null);

  useEffect(() => {
    onDetectRef.current = onDetect;
  }, [onDetect]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !navigator.mediaDevices?.getUserMedia) return;

    let stopped = false;
    let controls: { stop: () => void } | null = null;
    const lastSeen = new Map<string, number>();

    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        if (stopped) return;

        const reader = new BrowserMultiFormatReader();
        const started = await reader.decodeFromVideoDevice(
          undefined,
          video,
          (result) => {
            if (!result) return;
            const code = result.getText().trim();
            if (!code) return;

            const now = Date.now();
            if (now - (lastSeen.get(code) ?? 0) < REPEAT_WINDOW_MS) return;
            lastSeen.set(code, now);

            navigator.vibrate?.(40);
            onDetectRef.current(code);
          },
        );

        if (stopped) {
          started.stop();
          return;
        }
        controls = started;
        setStarting(false);
      } catch (cause) {
        if (stopped) return;
        const name = cause instanceof Error ? cause.name : "";
        setError(
          name === "NotAllowedError"
            ? "Camera permission was denied. Allow camera access in the browser and try again."
            : name === "NotFoundError"
              ? "No camera was found on this device."
              : "Could not start the camera.",
        );
        setStarting(false);
      }
    })();

    return () => {
      stopped = true;
      controls?.stop();
    };
  }, []);

  if (error) {
    return (
      <p className="text-sm text-destructive" role="alert">
        {error}
      </p>
    );
  }

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden border bg-black">
      <video
        ref={videoRef}
        className="size-full object-cover"
        muted
        playsInline
        aria-label="Camera preview"
      />
      {starting ? (
        <p className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-4 text-center text-sm text-white/80">
          Starting camera…
          <span className="text-xs text-white/60">
            If your browser asks, allow camera access.
          </span>
        </p>
      ) : null}
    </div>
  );
}
