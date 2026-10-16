import Link from "next/link";
import { ArrowRight, type AppIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * A card on the classroom overview: an outlined icon and a title, a link on
 * the right ("View all"), a hairline, then the content. Plain white on purpose;
 * the blue tiles beside it carry the colour.
 */
export function DashCard({
  title,
  icon: Icon,
  action,
  children,
  className,
  bodyClassName,
  ...rest
}: {
  title: string;
  icon: AppIcon;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
} & Omit<React.ComponentProps<"section">, "title">) {
  return (
    <section className={cn("flex min-w-0 flex-col rounded-lg border bg-card", className)} {...rest}>
      <header className="flex items-center justify-between gap-3 px-5 pt-4 pb-3.5">
        <h2 className="flex min-w-0 items-center gap-2.5 text-[16px] font-semibold tracking-tight">
          <Icon className="size-5 shrink-0 text-foreground/75" aria-hidden />
          <span className="truncate">{title}</span>
        </h2>
        {action}
      </header>
      <div className="mx-5 border-t" />
      <div className={cn("flex-1 px-5 py-3", bodyClassName)}>{children}</div>
    </section>
  );
}

/** "View all →" in a card's header. */
export function CardLink({ href, children = "View all" }: { href: string; children?: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="group/link inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-primary hover:underline hover:underline-offset-4"
    >
      {children}
      <ArrowRight className="size-3.5 transition-transform motion-safe:group-hover/link:translate-x-0.5" aria-hidden />
    </Link>
  );
}

const PILL_TONE = {
  brand: "tone-brand",
  neutral: "tone-neutral",
  success: "tone-success",
  warning: "tone-warning",
  danger: "tone-danger",
} as const;

/** A short status in capitals ("UP NEXT", "2 TO REVIEW"): always a word, never only a colour. */
export function Pill({ tone, children, className }: { tone: keyof typeof PILL_TONE; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        PILL_TONE[tone],
        "inline-flex shrink-0 items-center gap-1 rounded-sm bg-tone-soft px-2 py-1 text-[11px] leading-none font-semibold tracking-[0.06em] whitespace-nowrap text-tone uppercase ring-1 ring-tone-line/50 ring-inset",
        className
      )}
    >
      {children}
    </span>
  );
}
