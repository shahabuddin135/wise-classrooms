"use client";

import { useRef, useState, useTransition } from "react";
import { CheckCircle2, Paperclip, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { toast } from "@/components/ui/toast";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { claimPaymentAction, requestFeeProofUploadAction } from "@/lib/actions/fees";
import { createClient } from "@/lib/supabase/client";
import { formatMoney, parseAmount, toInputString } from "@/lib/fees/money";
import { PAYMENT_METHODS } from "@/lib/fees/periods";
import { formatBytes } from "@/lib/files/kinds";

const PROOF_ACCEPT = "image/png,image/jpeg,image/webp,application/pdf";
const PROOF_MAX = 5 * 1024 * 1024;

/**
 * "I've paid" (FEE-05): what you paid, how, and a screenshot if you have one.
 * Nothing counts until the teacher confirms, and the dialog says so.
 */
export function PayDialog({
  portalId,
  due,
  today,
  children,
}: {
  portalId: string;
  due: { id: string; label: string; amountMinor: number; confirmedMinor: number; currency: string };
  today: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {/* The page's own button opens it; it must be a single element. */}
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tell your teacher you&apos;ve paid</DialogTitle>
          <DialogDescription>
            {due.label}. Your teacher checks it and confirms, then you get a receipt.
          </DialogDescription>
        </DialogHeader>
        {open ? <PayForm portalId={portalId} due={due} today={today} onDone={() => setOpen(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function PayForm({
  portalId,
  due,
  today,
  onDone,
}: {
  portalId: string;
  due: { id: string; label: string; amountMinor: number; confirmedMinor: number; currency: string };
  today: string;
  onDone: () => void;
}) {
  const [pending, start] = useTransition();
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const left = Math.max(0, due.amountMinor - due.confirmedMinor);

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    // Copy the File out before touching the input: clearing it first empties
    // the live FileList (a real bug once, in submissions).
    const picked = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!picked) return;
    if (picked.size > PROOF_MAX) {
      setFieldErrors({ proof: [`That file is ${formatBytes(picked.size)}. Screenshots can be up to ${formatBytes(PROOF_MAX)}.`] });
      return;
    }
    setFieldErrors({});
    setFile(picked);
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const amount = parseAmount(String(fd.get("amount") ?? ""), due.currency);
    setError(null);
    setFieldErrors({});
    if (amount === null || amount < 1) {
      setFieldErrors({ amount_minor: ["Enter the amount you paid."] });
      return;
    }
    start(async () => {
      let proofPath: string | null = null;
      if (file) {
        setStatus("Uploading the screenshot…");
        const target = await requestFeeProofUploadAction(portalId, { due_id: due.id, name: file.name, size_bytes: file.size });
        if (!target.ok) {
          setStatus(null);
          setError(target.message);
          return;
        }
        const { error: upError } = await createClient()
          .storage.from("private_files")
          .uploadToSignedUrl(target.data.storage_path, target.data.token, file);
        if (upError) {
          setStatus(null);
          setError("The screenshot didn't upload. Check your connection and try again.");
          return;
        }
        proofPath = target.data.storage_path;
      }
      setStatus(proofPath ? "Checking the screenshot…" : "Sending…");
      const res = await claimPaymentAction(portalId, {
        due_id: due.id,
        amount_minor: amount,
        method: String(fd.get("method") ?? "easypaisa"),
        reference: String(fd.get("reference") ?? ""),
        paid_on: String(fd.get("paid_on") ?? today),
        proof_path: proofPath,
      });
      setStatus(null);
      if (res.ok) {
        toast("Sent. Your teacher will check it.", "success");
        onDone();
        return;
      }
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      setError(res.message);
    });
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-3">
      <FormError message={error} />
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label htmlFor="claim-amount">Amount you paid ({due.currency})</Label>
          <Input
            id="claim-amount"
            name="amount"
            inputMode="decimal"
            defaultValue={toInputString(left || due.amountMinor, due.currency)}
            aria-invalid={!!fieldErrors.amount_minor}
            aria-describedby="claim-amount-error"
          />
        </div>
        <div>
          <Label htmlFor="claim-method">Paid by</Label>
          <Select id="claim-method" name="method" defaultValue="easypaisa">
            {PAYMENT_METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <FieldError id="claim-amount-error" messages={fieldErrors.amount_minor} />
      {left && left !== due.amountMinor ? (
        <p className="text-[12px] text-muted-foreground">{formatMoney(left, due.currency)} is left to pay.</p>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label htmlFor="claim-ref">Transaction ID (optional)</Label>
          <Input id="claim-ref" name="reference" maxLength={120} autoComplete="off" />
        </div>
        <div>
          <Label htmlFor="claim-date">Paid on</Label>
          <Input id="claim-date" name="paid_on" type="date" defaultValue={today} max={today} />
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-sm font-medium">Screenshot (optional)</span>
        <input ref={fileRef} type="file" accept={PROOF_ACCEPT} onChange={pick} className="sr-only" aria-describedby="claim-proof-error" />
        {file ? (
          <p className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-[13px]">
            <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
            <span className="min-w-0 flex-1 truncate">{file.name}</span>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove the screenshot" onClick={() => setFile(null)}>
              <X aria-hidden />
            </Button>
          </p>
        ) : (
          <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
            <Paperclip aria-hidden /> Attach a screenshot
          </Button>
        )}
        <FieldError id="claim-proof-error" messages={fieldErrors.proof} />
      </div>

      {status ? (
        <p role="status" className="text-[13px] text-muted-foreground">
          {status}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send to my teacher"}
        </Button>
      </DialogFooter>
    </form>
  );
}
