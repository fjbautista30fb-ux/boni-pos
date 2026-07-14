"use client";

import { useEffect, useState } from "react";
import { CheckIcon, CopyIcon, QrCodeIcon } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";

import { ManagementModal } from "@/components/management/management-modal";
import { PageHeader } from "@/components/management/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SellerCatalogQr({
  storeId,
  storeName,
}: {
  storeId: string | number;
  storeName: string;
}) {
  const [open, setOpen] = useState(false);
  const [catalogUrl, setCatalogUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCatalogUrl(`${window.location.origin}/s/${storeId}`);
  }, [storeId]);

  async function copyLink() {
    if (!catalogUrl) return;

    try {
      await navigator.clipboard.writeText(catalogUrl);
      setCopied(true);
      toast.success("Catalog link copied");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy link");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        description="Overview for your store."
        action={
          <Button
            type="button"
            size="sm"
            className="w-full sm:w-auto"
            onClick={() => setOpen(true)}
          >
            <QrCodeIcon data-icon="inline-start" />
            Catalog QR
          </Button>
        }
      />

      <ManagementModal
        open={open}
        onOpenChange={setOpen}
        title="Store catalog"
        description={`Customers can open this page to see items available at ${storeName}. Print or save the QR for your storefront.`}
      >
        <div className="flex flex-col items-center gap-4">
          <div className="flex shrink-0 justify-center bg-white p-3 ring-1 ring-border">
            {catalogUrl ? (
              <QRCodeSVG
                value={catalogUrl}
                size={168}
                level="M"
                marginSize={1}
                title={`QR code for ${storeName} catalog`}
              />
            ) : (
              <div className="size-[168px] bg-muted" aria-hidden />
            )}
          </div>

          <div className="w-full space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="catalog-url"
                className="text-xs font-medium tracking-wider text-muted-foreground uppercase"
              >
                Catalog link
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="catalog-url"
                  readOnly
                  value={catalogUrl}
                  className="h-11 font-mono text-sm sm:h-9"
                  aria-label="Store catalog URL"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 shrink-0 sm:h-9"
                  onClick={copyLink}
                  disabled={!catalogUrl}
                >
                  {copied ? (
                    <CheckIcon data-icon="inline-start" />
                  ) : (
                    <CopyIcon data-icon="inline-start" />
                  )}
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Open the link to preview what customers see. Cost, SKU, and stock
              counts stay private.
            </p>
          </div>
        </div>
      </ManagementModal>
    </div>
  );
}
