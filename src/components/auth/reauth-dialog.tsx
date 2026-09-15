"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { FormError } from "@/components/auth/auth-shell";
import { reauthAction } from "@/lib/actions/auth";

/**
 * Confirms the user's password (sets the recent-reauth cookie) before running a
 * high-risk action. Calls `onConfirmed` once reauth succeeds.
 */
export function ReauthDialog({
  open,
  onClose,
  onConfirmed,
  title = "Confirm it's you",
}: {
  open: boolean;
  onClose: () => void;
  onConfirmed: () => void;
  title?: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          const fd = new FormData(e.currentTarget);
          start(async () => {
            const res = await reauthAction({ password: String(fd.get("password") ?? "") });
            if (res.ok) {
              onClose();
              onConfirmed();
            } else setError(res.message);
          });
        }}
      >
        <FormError message={error} />
        <p className="text-sm text-muted-foreground">
          For your security, please re-enter your password to continue.
        </p>
        <div>
          <Label htmlFor="reauth-pw">Password</Label>
          <PasswordInput id="reauth-pw" name="password" autoComplete="current-password" required />
        </div>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Confirming…" : "Confirm"}
        </Button>
      </form>
    </Modal>
  );
}
