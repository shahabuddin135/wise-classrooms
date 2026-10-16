"use client";

import { useState } from "react";
import { Check, Share2 } from "@/components/icons";
import { Button } from "@/components/ui/button";

export function ShareButton({ className }: { className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      className={className}
      onClick={async () => {
        try {
          const url = window.location.href;
          if (navigator.share) await navigator.share({ url });
          else {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }
        } catch {
          /* dismissed */
        }
      }}
    >
      {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
      {copied ? "Copied" : "Share"}
    </Button>
  );
}
