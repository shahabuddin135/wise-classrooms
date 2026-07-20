"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { joinPortalAction } from "@/lib/actions/members";

export function JoinForm({ slug }: { slug: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    const fd = new FormData(e.currentTarget);
    const input = { slug, code: String(fd.get("code") ?? "").toUpperCase() };
    startTransition(async () => {
      const res = await joinPortalAction(input);
      if (res.ok) {
        router.push(`/p/${slug}`);
        router.refresh();
        return;
      }
      if (res.code === "VALIDATION_ERROR" && res.fieldErrors) setFieldErrors(res.fieldErrors);
      setFormError(res.message);
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormError message={formError} />
      <div>
        <Label htmlFor="code">Class code</Label>
        <Input
          id="code"
          name="code"
          autoCapitalize="characters"
          className="font-mono text-lg tracking-widest"
          placeholder="ABC123"
          maxLength={6}
          required
          aria-invalid={!!fieldErrors.code}
          aria-describedby="code-error"
        />
        <FieldError id="code-error" messages={fieldErrors.code} />
      </div>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Joining…" : "Join class"}
      </Button>
    </form>
  );
}
