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
        <Brand href={brandHref} />
        <div className="flex items-center gap-2">{right}</div>
      </div>
    </header>
  );
}
