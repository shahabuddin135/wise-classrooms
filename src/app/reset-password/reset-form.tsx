"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { resetConfirmAction } from "@/lib/actions/auth";

export function ResetForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    const fd = new FormData(e.currentTarget);
    const input = { password: String(fd.get("password") ?? "") };
    startTransition(async () => {
      const res = await resetConfirmAction(input);
      if (res.ok) {
        router.push("/login?reset=1");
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
        <Label htmlFor="password">New password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={!!fieldErrors.password}
          aria-describedby="password-error"
        />
        <FieldError id="password-error" messages={fieldErrors.password} />
      </div>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Saving…" : "Set new password"}
      </Button>
    </form>
  );
}
