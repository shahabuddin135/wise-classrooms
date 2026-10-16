import Link from "next/link";
import { ArrowRight, type AppIcon } from "@/components/icons";
import { LOGO_DOT } from "@/components/dashboard/logo-dots";
import { cn } from "@/lib/utils";

export type SectionTile = {
  key: string;
  title: string;
  subtitle: string;
  href: string;
  icon: AppIcon;
  /** The large faded character behind the title: a letter, or a symbol. */
  mark: string;
  tour?: string;
};

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The overview's way into the classroom: four big blue tiles, flush in a grid,
 * each a whole-tile link with a live line under its name ("7 assignments · 3
 * to review"). The numbering ("01 / 04"), its dot in one of the logo's four
 * colours, and the faded letter are decoration.
 */
export function SectionTiles({ tiles, className }: { tiles: SectionTile[]; className?: string }) {
  return (
    <ul className={cn("grid gap-0.5 overflow-hidden rounded-md sm:grid-cols-2", className)}>
      {tiles.map((t, i) => (
        <li key={t.key} className="min-w-0">
          <Link
            href={t.href}
            data-tour={t.tour}
            className="group relative flex h-full min-h-44 flex-col justify-between gap-6 overflow-hidden bg-tile p-5 text-tile-foreground outline-none transition-[filter] hover:brightness-110 focus-visible:ring-4 focus-visible:ring-white/70 focus-visible:ring-inset sm:min-h-56 sm:p-6"
          >
            <span
              aria-hidden
              className="pointer-events-none absolute -right-2 -bottom-12 font-display text-[14rem] leading-none font-medium text-white/[0.08] transition-transform duration-500 select-none motion-safe:group-hover:-translate-x-2 sm:-bottom-16 sm:text-[15rem]"
            >
              {t.mark}
            </span>

            <span className="relative flex items-start justify-between gap-3">
              <span className="flex size-11 items-center justify-center border-[1.5px] border-white/75 sm:size-12">
                <t.icon className="size-[22px]" aria-hidden />
              </span>
              <span className="tabular inline-flex items-center gap-2 pt-1 text-[12px] font-medium tracking-[0.14em] text-white/80">
                <span aria-hidden className={cn("size-2 rounded-full ring-2 ring-white/80", LOGO_DOT[i % LOGO_DOT.length])} />
                {pad(i + 1)} / {pad(tiles.length)}
              </span>
            </span>

            <span className="relative block min-w-0">
              <span className="block truncate pb-[0.14em] font-display text-[32px] leading-[1.2] font-normal tracking-[0.01em] sm:text-[34px] 2xl:text-[38px]">{t.title}</span>
              <span className="mt-0.5 flex items-end justify-between gap-4">
                <span className="line-clamp-2 min-w-0 text-[14px] leading-snug text-white/85 sm:text-[15px]">{t.subtitle}</span>
                <span className="flex size-10 shrink-0 items-center justify-center border-[1.5px] border-white/80 transition-colors group-hover:bg-white group-hover:text-tile sm:size-11">
                  <ArrowRight className="size-5" aria-hidden />
                </span>
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
