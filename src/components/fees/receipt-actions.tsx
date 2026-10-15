"use client";

import { useState, useTransition } from "react";
import { Printer, WhatsApp } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/components/auth/auth-shell";
import { toast } from "@/components/ui/toast";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { voidPaymentAction } from "@/lib/actions/fees";

/** Print, share as text on WhatsApp, and (teachers) void a mistaken payment. */
export function ReceiptActions({
  portalId,
  paymentId,
  shareText,
  canVoid,
}: {
  portalId: string;
  paymentId: string;
  shareText: string;
  canVoid: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <Button variant="outline" onClick={() => window.print()}>
        <Printer aria-hidden /> Print
      </Button>
      <Button asChild variant="outline">
        <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer">
          <WhatsApp aria-hidden /> Send on WhatsApp
        </a>
      </Button>
      {canVoid ? <VoidPayment portalId={portalId} paymentId={paymentId} /> : null}
    </div>
  );
}

function VoidPayment({ portalId, paymentId }: { portalId: string; paymentId: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="text-danger hover:bg-danger/10 hover:text-danger">
          Void this payment
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Void this payment?</DialogTitle>
          <DialogDescription>
            For a payment recorded by mistake. The receipt keeps its number, marked void, and stops counting. If the
            fee is no longer covered, it reopens.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const reason = String(new FormData(e.currentTarget).get("reason") ?? "").trim();
            setError(null);
            start(async () => {
              const res = await voidPaymentAction(portalId, { payment_id: paymentId, reason });
              if (res.ok) {
                toast("Payment voided", "success");
                setOpen(false);
              } else setError(res.message);
            });
          }}
        >
          <FormError message={error} />
          <div>
            <Label htmlFor="void-reason">Why</Label>
            <Textarea id="void-reason" name="reason" rows={2} maxLength={300} placeholder="Typed the wrong amount" required />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Keep it
            </Button>
            <Button type="submit" disabled={pending} className="bg-danger text-white hover:bg-danger/90">
              {pending ? "Voiding…" : "Void payment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
