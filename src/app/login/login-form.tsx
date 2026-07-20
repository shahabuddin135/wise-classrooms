"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { loginAction } from "@/lib/actions/auth";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setUnverifiedEmail(null);
    const fd = new FormData(e.currentTarget);
    const input = {
      email: String(fd.get("email") ?? ""),
      password: String(fd.get("password") ?? ""),
    };
    startTransition(async () => {
      const res = await loginAction(input);
      if (res.ok) {
        router.push(next);
        router.refresh();
        return;
      }
      if (res.code === "VALIDATION_ERROR" && res.fieldErrors) {
        setFieldErrors(res.fieldErrors);
      }
      // Unverified account → offer a resend path carrying the email + next.
      if (/verify your email/i.test(res.message)) setUnverifiedEmail(input.email);
      setFormError(res.message);
    });
  }

  const verifyHref = unverifiedEmail
    ? `/verify?email=${encodeURIComponent(unverifiedEmail)}${next && next !== "/me" ? `&next=${encodeURIComponent(next)}` : ""}`
    : null;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormError message={formError} />
      {verifyHref ? (
        <p className="-mt-2 text-sm">
          <Link href={verifyHref} className="font-medium text-primary hover:underline">
            Resend the verification email →
          </Link>
        </p>
      ) : null}

      <div>
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          aria-invalid={!!fieldErrors.email}
          aria-describedby="email-error"
        />
        <FieldError id="email-error" messages={fieldErrors.email} />
      </div>

      <div>
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Password</Label>
          <a href="/forgot-password" className="text-sm text-primary hover:underline">
            Forgot?
          </a>
        </div>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          required
          aria-invalid={!!fieldErrors.password}
          aria-describedby="password-error"
        />
        <FieldError id="password-error" messages={fieldErrors.password} />
      </div>

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
