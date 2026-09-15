import { ExternalLink } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * External link that clearly signals it leaves the portal and is safe against
 * tab-nabbing / open-redirects (only http(s), rel=noopener). (Shared UI.)
 */
export function SafeExternalLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  const isHttp = /^https?:\/\//i.test(href);
  if (!isHttp) return <span className={className}>{children}</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className={cn("inline-flex items-center gap-1.5 text-primary hover:underline", className)}
    >
      {children}
      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span className="sr-only">(opens in a new tab, leaves the portal)</span>
    </a>
  );
}
