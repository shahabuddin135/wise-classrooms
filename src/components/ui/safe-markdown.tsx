"use client";

import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { safeInternalPath } from "@/lib/safe-redirect";
import { cn } from "@/lib/utils";

/**
 * Markdown written by a user, rendered safely.
 *
 * - Raw HTML in the source is dropped (skipHtml), never parsed or rendered.
 * - Links survive only as http(s), mailto, or a classroom page ("/p/…", checked
 *   the same way as login redirects, never prefetched); anything else
 *   (javascript:, data:, "//other.site", "/api/…") becomes plain text. External links open in a new tab
 *   without an opener; site paths navigate in place.
 * - Images are NOT loaded: a remote image in someone's Markdown would tell its
 *   host the viewer's IP and when they opened it. The alt text is shown instead.
 *
 * react-markdown builds React elements from a syntax tree — there is no
 * dangerouslySetInnerHTML anywhere on this path.
 */

const SAFE_URL = /^(https?:|mailto:)/i;

function urlTransform(url: string): string {
  const u = url.trim();
  if (SAFE_URL.test(u)) return u;
  // Site links only to classroom pages: never to /api or /auth routes, which a
  // crafted link could otherwise make the viewer's browser request.
  if (u.startsWith("/p/")) return safeInternalPath(u, "");
  return "";
}

const components: Components = {
  a: ({ href, children }) =>
    !href ? (
      <span>{children}</span>
    ) : href.startsWith("/") ? (
      <Link href={href} prefetch={false} className="text-primary underline underline-offset-2">
        {children}
      </Link>
    ) : (
      <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-primary underline underline-offset-2">
        {children}
      </a>
    ),
  img: ({ alt }) => <span className="text-muted-foreground">[image{alt ? `: ${alt}` : ""}]</span>,
  h1: ({ children }) => <h1 className="mt-5 mb-2 text-xl font-semibold first:mt-0">{children}</h1>,
  h2: ({ children }) => <h2 className="mt-5 mb-2 text-lg font-semibold first:mt-0">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-4 mb-1.5 text-base font-semibold first:mt-0">{children}</h3>,
  p: ({ children }) => <p className="my-2 leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>,
  blockquote: ({ children }) => <blockquote className="my-3 border-l-2 pl-3 text-muted-foreground">{children}</blockquote>,
  code: ({ children, className }) => (
    <code className={cn("rounded bg-muted px-1 py-0.5 font-mono text-[0.9em]", className)}>{children}</code>
  ),
  pre: ({ children }) => (
    <pre className="my-3 overflow-x-auto rounded-md bg-muted p-3 font-mono text-[13px] [&>code]:bg-transparent [&>code]:p-0">
      {children}
    </pre>
  ),
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto">
      <table className="w-full border-collapse text-[13px]">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border px-2 py-1 text-left font-semibold">{children}</th>,
  td: ({ children }) => <td className="border px-2 py-1 align-top">{children}</td>,
  hr: () => <hr className="my-4" />,
};

export function SafeMarkdown({ source, className }: { source: string; className?: string }) {
  return (
    <div className={cn("text-[14px] break-words", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml urlTransform={urlTransform} components={components}>
        {source}
      </ReactMarkdown>
    </div>
  );
}
