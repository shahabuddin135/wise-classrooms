"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Mail } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { saveAccountAction, setPasswordAction } from "@/lib/actions/guest";

/**
 * GUEST-02: a guest adds an email. Nothing changes until they open the link,
 * and the page says so, so nobody thinks they're saved when they're not.
 */
export function SaveAccountForm() {
  const [pending, start] = useTransition();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  function send(email: string) {
    setFormError(null);
    setFieldErrors({});
    start(async () => {
      const res = await saveAccountAction({ email });
      if (res.ok) {
        setSentTo(res.data.email);
        return;
      }
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      setFormError(res.message);
    });
  }

  if (sentTo) {
    return (
      <div className="space-y-3" role="status">
        <p className="flex items-start gap-2 text-sm">
          <Mail className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            We sent a link to <strong className="font-semibold">{sentTo}</strong>. Open it on this device to finish
            saving. Until then this is still a guest account.
          </span>
        </p>
        <FormError message={formError} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => send(sentTo)}>
            {pending ? "Sending…" : "Send it again"}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setSentTo(null)}>
            Use a different email
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        send(String(new FormData(e.currentTarget).get("email") ?? ""));
      }}
    >
      <FormError message={formError} />
      <div>
        <Label htmlFor="save-email">Your email</Label>
        <Input
          id="save-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          aria-invalid={!!fieldErrors.email}
          aria-describedby="save-email-error"
        />
        <FieldError id="save-email-error" messages={fieldErrors.email} />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Sending the link…" : "Save my account"}
      </Button>
    </form>
  );
}

/** GUEST-03: straight after saving, a password for signing in elsewhere. */
export function SetPasswordForm() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  if (done) {
    return (
      <p className="flex items-center gap-2 text-sm font-medium text-success" role="status">
        <CheckCircle2 className="size-4" aria-hidden /> Password set. You can sign in on any device now.
      </p>
    );
  }

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const password = String(new FormData(e.currentTarget).get("password") ?? "");
        setFormError(null);
        setFieldErrors({});
        start(async () => {
          const res = await setPasswordAction({ password });
          if (res.ok) {
            setDone(true);
            router.replace("/settings/account");
            return;
          }
          if (res.fieldErrors) setFieldErrors(res.fieldErrors);
          setFormError(res.message);
        });
      }}
    >
      <FormError message={formError} />
      <div>
        <Label htmlFor="new-password">Choose a password</Label>
        <PasswordInput
          id="new-password"
          name="password"
          autoComplete="new-password"
          required
          aria-invalid={!!fieldErrors.password}
          aria-describedby="new-password-error"
        />
        <FieldError id="new-password-error" messages={fieldErrors.password} />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Set password"}
      </Button>
    </form>
  );
}
