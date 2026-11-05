"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon, PrinterIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export function SummaryActions({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Summary copied", {
        description: "Paste it into Messenger, Viber or SMS.",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy", {
        description: "Select the text below and copy it manually.",
      });
    }
  }

  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <Button type="button" size="sm" variant="outline" onClick={copy}>
        {copied ? (
          <CheckIcon data-icon="inline-start" />
        ) : (
          <CopyIcon data-icon="inline-start" />
        )}
        Copy as text
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => window.print()}
      >
        <PrinterIcon data-icon="inline-start" />
        Print
      </Button>
    </div>
  );
}
