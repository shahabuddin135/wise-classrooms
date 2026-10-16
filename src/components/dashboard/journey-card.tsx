import Link from "next/link";
import { ArrowRight, Users } from "@/components/icons";
import { LogoDots } from "@/components/dashboard/logo-dots";
import { cn } from "@/lib/utils";

/**
 * The classroom's headcount, said warmly: the one card in the logo's green,
 * with the logo's four dots, so the accent is the brand's own colour.
 */
export function JourneyCard({ count, href, className }: { count: number; href: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "group relative flex min-h-48 flex-col justify-between overflow-hidden rounded-lg bg-logo-green-deep p-5 text-white outline-none focus-visible:ring-4 focus-visible:ring-logo-green/60",
        className
      )}
    >
      <span
        aria-hidden
        className="tabular pointer-events-none absolute -right-2 -bottom-12 font-display text-[13rem] leading-none font-medium text-white/[0.09] select-none transition-transform duration-500 motion-safe:group-hover:-translate-x-2"
      >
        {count}
      </span>
      <span className="relative flex items-center justify-between">
        <Users className="size-6" aria-hidden />
        <LogoDots className="rounded-md bg-white p-1.5 shadow-sm" />
      </span>
      <span className="relative mt-6 flex items-end justify-between gap-4">
        <span className="min-w-0">
          <span className="tabular block font-display text-[52px] leading-none font-normal">{count}</span>
          <span className="mt-2 block text-[15px] font-semibold">{count === 1 ? "person" : "people"} on this journey</span>
          <span className="mt-0.5 block text-[14px] text-white/85">Build, learn, and grow together.</span>
        </span>
        <span className="flex size-10 shrink-0 items-center justify-center border-[1.5px] border-white/85 transition-colors group-hover:bg-white group-hover:text-logo-green-deep">
          <ArrowRight className="size-5" aria-hidden />
        </span>
      </span>
    </Link>
  );
}
