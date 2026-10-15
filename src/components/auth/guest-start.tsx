"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, Presentation } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { startGuestAction } from "@/lib/actions/guest";
import { cn } from "@/lib/utils";

type Intent = "teach" | "learn";

const CHOICES: { value: Intent; label: string; hint: string; Icon: typeof GraduationCap }[] = [
  { value: "teach", label: "I teach", hint: "Set up a classroom", Icon: Presentation },
  { value: "learn", label: "I'm a student", hint: "Join my class", Icon: GraduationCap },
];

/**
 * Start as a guest: a name, what you came to do, one button (GUEST-01).
 *
 * Used on /start, under the sign-in forms, and on a class's join and invite
 * pages, so a student who taps a link in a WhatsApp group is in the class in
 * one step. `intent` fixes the choice where the page already knows it (an
 * invite is always for learning); `next` is where to go afterwards.
 */
export function GuestStart({
  next,
  intent: fixedIntent,
  submitLabel,
  className,
}: {
  next?: string;
  intent?: Intent;
  submitLabel?: string;
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [intent, setIntent] = useState<Intent | null>(fixedIntent ?? null);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    const name = String(new FormData(e.currentTarget).get("display_name") ?? "");
    if (!intent) {
      setFieldErrors({ intent: ["Choose one."] });
      return;
    }
    startTransition(async () => {
      const res = await startGuestAction({ display_name: name, intent }, next);
      if (res.ok) {
        router.push(res.data.next);
        router.refresh();
        return;
      }
      if (res.code === "VALIDATION_ERROR" && res.fieldErrors) setFieldErrors(res.fieldErrors);
      setFormError(res.message);
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className={cn("space-y-4", className)}>
      <FormError message={formError} />

      <div>
        <Label htmlFor="guest-name">What should we call you?</Label>
        <Input
          id="guest-name"
          name="display_name"
          autoComplete="name"
          placeholder="Your name"
          maxLength={60}
          required
          aria-invalid={!!fieldErrors.display_name}
          aria-describedby="guest-name-error"
        />
        <FieldError id="guest-name-error" messages={fieldErrors.display_name} />
      </div>

      {fixedIntent ? null : (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">I&apos;m here to</legend>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-describedby="guest-intent-error">
            {CHOICES.map(({ value, label, hint, Icon }) => {
              const selected = intent === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setIntent(value)}
                  className={cn(
                    "flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    selected ? "border-primary bg-primary-soft" : "hover:bg-muted/60"
                  )}
                >
                  <Icon className={cn("size-5", selected ? "text-primary" : "text-muted-foreground")} aria-hidden />
                  <span className="text-sm font-semibold">{label}</span>
                  <span className="text-[12px] text-muted-foreground">{hint}</span>
                </button>
              );
            })}
          </div>
          <FieldError id="guest-intent-error" messages={fieldErrors.intent} />
        </fieldset>
      )}

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Getting you in…" : (submitLabel ?? "Continue as a guest")}
      </Button>
      <p className="text-center text-[12px] text-muted-foreground">
        No email needed. Your work is kept on this device until you save your account.
      </p>
    </form>
  );
}
