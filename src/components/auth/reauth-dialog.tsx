"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { AuthDivider, FormError } from "@/components/auth/auth-shell";
import { GoogleButton } from "@/components/auth/google-button";
import { reauthAction, reauthOptionsAction } from "@/lib/actions/auth";

/**
 * Confirms it's really the user (sets the recent-reauth cookie) before running a
 * high-risk action. Calls `onConfirmed` once reauth succeeds.
 *
 * Opening it first asks the server how: a password, Google for accounts linked
 * to it (which may have no password at all), or neither when the user already
 * confirmed inside the window. That last case is how a Google confirmation
 * finishes: it leaves the page and comes back, the user repeats the action, and
 * this time the dialog lets it straight through.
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
  const [methods, setMethods] = useState<{ password: boolean; google: boolean } | null>(null);

  // Callers pass new closures every render; the lookup below needs the latest.
  const handlers = useRef({ onClose, onConfirmed });
  useEffect(() => {
    handlers.current = { onClose, onConfirmed };
  });

  useEffect(() => {
    if (!open) {
      setMethods(null);
      setError(null);
      return;
    }
    let live = true;
    reauthOptionsAction()
      .then((res) => {
        if (!live) return;
        if (res.ok && res.data.fresh) {
          handlers.current.onClose();
          handlers.current.onConfirmed();
          return;
        }
        setMethods(res.ok ? res.data : { password: true, google: false });
      })
      // If the lookup itself fails, fall back to the password form.
      .catch(() => live && setMethods({ password: true, google: false }));
    return () => {
      live = false;
    };
  }, [open]);

  return (
    <Modal open={open && methods !== null} onClose={onClose} title={title}>
      <div className="space-y-4">
        {methods?.google ? (
          <>
            <p className="text-sm text-muted-foreground">
              For your security, confirm with Google. You&apos;ll come back to this page; then do it again and it goes
              straight through.
            </p>
            <GoogleButton reauth />
          </>
        ) : null}
        {methods?.google && methods.password ? <AuthDivider /> : null}
        {methods?.password ? (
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
            {methods.google ? null : (
              <p className="text-sm text-muted-foreground">
                For your security, please re-enter your password to continue.
              </p>
            )}
            <div>
              <Label htmlFor="reauth-pw">Password</Label>
              <PasswordInput id="reauth-pw" name="password" autoComplete="current-password" required />
            </div>
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? "Confirming…" : "Confirm"}
            </Button>
          </form>
        ) : null}
      </div>
    </Modal>
  );
}
