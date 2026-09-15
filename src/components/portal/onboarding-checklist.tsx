import Link from "next/link";
import { Check } from "@/components/icons";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export type Step = { label: string; done: boolean; href?: string };

/** First-time owner setup checklist. Hidden once every step is done. */
export function OnboardingChecklist({ steps }: { steps: Step[] }) {
  const remaining = steps.filter((s) => !s.done).length;
  if (remaining === 0) return null;

  return (
    <Card className="mb-6 border-primary/30 bg-primary-soft/40">
      <CardHeader>
        <CardTitle>Get your portal ready</CardTitle>
        <CardDescription>{remaining} step{remaining === 1 ? "" : "s"} to go — you&apos;ve got this.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2">
          {steps.map((s) => (
            <li key={s.label} className="flex items-center gap-3 text-sm">
              <span
                aria-hidden
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                  s.done ? "bg-success text-success-foreground" : "border border-input bg-card"
                }`}
              >
                {s.done ? <Check className="h-3 w-3" /> : null}
              </span>
              <span className={s.done ? "text-muted-foreground line-through" : ""}>
                {s.href && !s.done ? (
                  <Link href={s.href} className="text-primary hover:underline">{s.label}</Link>
                ) : (
                  s.label
                )}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
