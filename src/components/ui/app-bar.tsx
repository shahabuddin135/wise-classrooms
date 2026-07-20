import { Brand } from "@/components/ui/brand";
import { cn } from "@/lib/utils";

/** Sticky top app bar. Brand left (small), actions right. `wide` widens it to
 *  the 1440px app layout and makes it a touch taller on desktop. */
export function AppBar({
  right,
  brandHref = "/",
  wide = false,
  className,
}: {
  right?: React.ReactNode;
  brandHref?: string;
  wide?: boolean;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-md",
        className
      )}
    >
      <div
        className={cn(
          "mx-auto flex items-center justify-between gap-3 px-4 sm:px-6",
          wide ? "h-14 max-w-[1440px] lg:h-16" : "h-14 max-w-5xl"
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <Brand href={brandHref} />
          {/* Developer credit — a small "on" light linking to the maker's GitHub. */}
          <a
            href="https://github.com/shahabuddin135"
            target="_blank"
            rel="noopener noreferrer"
            title="Built by Shahabuddin"
            aria-label="Built by Shahabuddin — GitHub profile"
            className="group inline-flex items-center gap-1.5"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-g-green/60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-g-green" />
            </span>
            <span className="hidden text-xs font-medium text-muted-foreground transition-colors group-hover:text-foreground sm:inline">
              by Shahabuddin
            </span>
          </a>
        </div>
        <div className="flex items-center gap-2">{right}</div>
      </div>
    </header>
  );
}
