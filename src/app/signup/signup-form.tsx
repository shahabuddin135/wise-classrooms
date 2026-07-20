"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { signupAction } from "@/lib/actions/auth";

export function SignupForm({ next }: { next?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    const fd = new FormData(e.currentTarget);
    const input = {
      display_name: String(fd.get("display_name") ?? ""),
      email: String(fd.get("email") ?? ""),
      password: String(fd.get("password") ?? ""),
    };
    startTransition(async () => {
      const res = await signupAction(input, next);
      if (res.ok) {
        if (res.data.requiresEmailConfirmation) {
          const q = new URLSearchParams({ email: input.email });
          if (next) q.set("next", next);
          router.push(`/verify?${q.toString()}`);
        } else {
          // Confirm email is disabled in Supabase, so signUp returned a session
          // and the SSR client has already persisted it to cookies.
          router.push(next ?? "/me");
          router.refresh();
        }
        return;
      }
      if (res.code === "VALIDATION_ERROR" && res.fieldErrors) {
        setFieldErrors(res.fieldErrors);
      }
      setFormError(res.message);
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormError message={formError} />

      <div>
        <Label htmlFor="display_name">Your name</Label>
        <Input
          id="display_name"
          name="display_name"
          autoComplete="name"
          required
          aria-invalid={!!fieldErrors.display_name}
          aria-describedby="display_name-error"
        />
        <FieldError id="display_name-error" messages={fieldErrors.display_name} />
      </div>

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
        <Label htmlFor="password">Password</Label>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="new-password"
          required
          aria-invalid={!!fieldErrors.password}
          aria-describedby="password-error"
        />
        <FieldError id="password-error" messages={fieldErrors.password} />
      </div>

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Creating your account…" : "Create account"}
      </Button>
    </form>
  );
}
