"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FieldError, FormError } from "@/components/auth/auth-shell";
import { toast } from "@/components/ui/toast";
import { saveFeePlanAction } from "@/lib/actions/fees";
import { CURRENCIES, parseAmount, toInputString } from "@/lib/fees/money";
import type { FeePlan } from "@/lib/data/fees";
import { cn } from "@/lib/utils";


/**
 * The classroom's fee (FEE-01): how much, how often, and how to pay.
 *
 * "How to pay" is the line families actually need, so it sits in the form, is
 * shown to students, and goes into every WhatsApp reminder.
 */
export function FeePlanForm({
  portalId,
  plan,
  thisMonth,
  today,
  onSaved,
}: {
  portalId: string;
  plan: FeePlan | null;
  /** "2026-10", in the classroom's timezone. */
  thisMonth: string;
  /** "2026-10-10", in the classroom's timezone. */
  today: string;
  onSaved?: () => void;
}) {
  const [pending, start] = useTransition();
  const [currency, setCurrency] = useState(plan?.currency ?? "PKR");
  const [cycle, setCycle] = useState<"monthly" | "once">(plan?.cycle ?? "monthly");
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    const fd = new FormData(e.currentTarget);
    const amount = parseAmount(String(fd.get("amount") ?? ""), currency);
    if (amount === null) {
      setFieldErrors({ amount_minor: ["Enter an amount, like 5000."] });
      return;
    }
    const startsOn = cycle === "monthly" ? `${String(fd.get("first_month") || thisMonth)}-01` : String(fd.get("due_date") ?? "");
    start(async () => {
      const res = await saveFeePlanAction(portalId, {
        amount_minor: amount,
        currency,
        cycle,
        due_day: Number(fd.get("due_day") ?? 10),
        starts_on: startsOn,
        instructions: String(fd.get("instructions") ?? ""),
        active: plan ? fd.get("active") === "on" : true,
      });
      if (res.ok) {
        toast("Fee saved", "success");
        onSaved?.();
        return;
      }
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      setFormError(res.message);
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormError message={formError} />

      <div className="grid grid-cols-[1fr_7rem] gap-2">
        <div>
          <Label htmlFor="fee-amount">Fee amount</Label>
          <Input
            id="fee-amount"
            name="amount"
            inputMode="decimal"
            autoComplete="off"
            placeholder="5000"
            defaultValue={plan ? toInputString(plan.amountMinor, plan.currency) : ""}
            aria-invalid={!!fieldErrors.amount_minor}
            aria-describedby="fee-amount-error"
          />
        </div>
        <div>
          <Label htmlFor="fee-currency">Currency</Label>
          <Select id="fee-currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <FieldError id="fee-amount-error" messages={fieldErrors.amount_minor} />

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">How often</legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { value: "monthly", label: "Every month", hint: "Billed month by month" },
              { value: "once", label: "Once", hint: "One fee for the course" },
            ] as const
          ).map((o) => (
            <label
              key={o.value}
              className={cn(
                "flex cursor-pointer flex-col gap-0.5 rounded-lg border p-3 transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50",
                cycle === o.value ? "border-primary bg-primary-soft" : "hover:bg-muted/60"
              )}
            >
              <input
                type="radio"
                name="cycle"
                value={o.value}
                checked={cycle === o.value}
                onChange={() => setCycle(o.value)}
                className="sr-only"
              />
              <span className="text-sm font-semibold">{o.label}</span>
              <span className="text-[12px] text-muted-foreground">{o.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {cycle === "monthly" ? (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label htmlFor="fee-due-day">Due each month on</Label>
            <Select id="fee-due-day" name="due_day" defaultValue={plan?.dueDay ?? 10}>
              {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  Day {d}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="fee-first-month">First month</Label>
            <Input
              id="fee-first-month"
              name="first_month"
              type="month"
              defaultValue={plan?.cycle === "monthly" ? plan.startsOn.slice(0, 7) : thisMonth}
            />
          </div>
        </div>
      ) : (
        <div>
          <Label htmlFor="fee-due-date">Due date</Label>
          <Input
            id="fee-due-date"
            name="due_date"
            type="date"
            defaultValue={plan?.cycle === "once" ? plan.startsOn : today}
            aria-invalid={!!fieldErrors.starts_on}
            aria-describedby="fee-due-date-error"
          />
          <FieldError id="fee-due-date-error" messages={fieldErrors.starts_on} />
        </div>
      )}

      <div>
        <Label htmlFor="fee-instructions">How to pay</Label>
        <Textarea
          id="fee-instructions"
          name="instructions"
          rows={3}
          maxLength={1000}
          defaultValue={plan?.instructions ?? ""}
          placeholder="Easypaisa 0300 1234567 (your name), or your bank IBAN or Raast ID. Send a screenshot after paying."
          aria-describedby="fee-instructions-hint"
        />
        <p id="fee-instructions-hint" className="mt-1 text-[12px] text-muted-foreground">
          Students see this, and it goes into your WhatsApp reminders.
        </p>
      </div>

      {plan ? (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={plan.isActive} className="size-4 accent-primary" />
          Fees are on for this classroom
        </label>
      ) : null}

      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? "Saving…" : plan ? "Save changes" : "Save fee"}
      </Button>
      {plan ? (
        <p className="text-[12px] text-muted-foreground">
          Changes apply to the next month you bill. Fees already billed keep their amount.
        </p>
      ) : null}
    </form>
  );
}
