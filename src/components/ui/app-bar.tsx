import { Brand } from "@/components/ui/brand";
import { cn } from "@/lib/utils";

/** Sticky top app bar. Brand left (small), actions right. */
export function AppBar({
  right,
  brandHref = "/",
  className,
}: {
  right?: React.ReactNode;
  brandHref?: string;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-md",
        className
      )}
    >
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <Brand href={brandHref} />
        <div className="flex items-center gap-2">{right}</div>
      </div>
    </header>
  );
}
