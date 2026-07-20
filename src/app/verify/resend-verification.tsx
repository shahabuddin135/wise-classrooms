"use client";

import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/components/auth/auth-shell";
import { toast } from "@/components/ui/toast";
import { resendVerificationAction } from "@/lib/actions/auth";

const COOLDOWN_SECONDS = 45;

export function ResendVerification({
  initialEmail = "",
  next,
}: {
  initialEmail?: string;
  next?: string;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  function resend() {
    setError(null);
    start(async () => {
      const res = await resendVerificationAction(email.trim(), next);
      if (res.ok) {
        toast("If that address needs verifying, a new link is on its way.", "success");
        setCooldown(COOLDOWN_SECONDS);
      } else {
        setError(res.message);
      }
    });
  }

  const disabled = pending || cooldown > 0 || !email.trim();

  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      <FormError message={error} />
      <div>
        <Label htmlFor="resend-email">Your email</Label>
        <Input
          id="resend-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
      </div>
      <Button type="button" variant="outline" className="w-full" disabled={disabled} onClick={resend}>
        {pending
          ? "Sending…"
          : cooldown > 0
            ? `Resend available in ${cooldown}s`
            : "Resend verification email"}
      </Button>
    </div>
  );
}
