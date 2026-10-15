"use client";

import { Children, isValidElement, useState, type ReactElement, type ReactNode } from "react";
import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import { Check, Copy } from "@/components/icons";
import { LANGUAGE_LABEL, highlight, type TokenKind } from "@/lib/ui/highlight";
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
  // Headings take the colour of whatever they sit in (a lesson's world, a
  // panel's tone), so the structure of a long lesson is visible at a scroll.
  h1: ({ children }) => <h1 className="mt-6 mb-2 text-xl font-bold first:mt-0">{children}</h1>,
  h2: ({ children }) => (
    <h2 className="mt-7 mb-2.5 flex items-center gap-2 text-lg font-bold text-tone first:mt-0 before:h-5 before:w-1 before:shrink-0 before:rounded-full before:bg-tone-fill">
      {children}
    </h2>
  ),
  h3: ({ children }) => <h3 className="mt-5 mb-1.5 text-[15px] font-semibold text-tone first:mt-0">{children}</h3>,
  p: ({ children }) => <p className="my-2.5 leading-relaxed">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
  ul: ({ children }) => <ul className="my-2.5 list-disc space-y-1.5 pl-5 marker:text-tone">{children}</ul>,
  ol: ({ children }) => <ol className="my-2.5 list-decimal space-y-1.5 pl-5 marker:font-semibold marker:text-tone">{children}</ol>,
  blockquote: ({ children }) => (
    <blockquote className="my-4 rounded-r-md border-l-4 border-tone-fill bg-tone-soft/60 px-4 py-2 text-foreground/90 [&>p]:my-1">
      {children}
    </blockquote>
  ),
  code: ({ children, className }) => (
    <code className={cn("rounded bg-tone-soft px-1.5 py-0.5 font-mono text-[0.88em] font-medium text-tone", className)}>{children}</code>
  ),
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  table: ({ children }) => (
    <div className="my-4 overflow-x-auto rounded-md border border-tone-line/70">
      <table className="w-full border-collapse text-[13px] [&_tbody_tr:nth-child(even)]:bg-muted/40">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b border-tone-line/70 bg-tone-soft px-3 py-2 text-left font-semibold text-tone">{children}</th>
  ),
  td: ({ children }) => <td className="border-b border-border/60 px-3 py-2 align-top">{children}</td>,
  hr: () => <hr className="my-6 border-tone-line/60" />,
};

/** Syntax colours on the always-dark code surface. */
const TOKEN_CLASS: Record<TokenKind, string> = {
  plain: "",
  keyword: "text-pink-300",
  string: "text-emerald-300",
  number: "text-orange-300",
  comment: "text-slate-400 italic",
  tag: "text-sky-300",
  attr: "text-amber-200",
  fn: "text-blue-300",
  prop: "text-cyan-300",
  punct: "text-slate-300",
};

/** The language chip on a code block: a colour per language, so HTML and CSS look different at a glance. */
const LANGUAGE_TONE: Record<string, string> = {
  html: "bg-orange-500/20 text-orange-200",
  css: "bg-sky-500/20 text-sky-200",
  js: "bg-yellow-400/20 text-yellow-100",
  javascript: "bg-yellow-400/20 text-yellow-100",
  json: "bg-emerald-500/20 text-emerald-200",
  sql: "bg-violet-500/20 text-violet-200",
  py: "bg-blue-500/20 text-blue-200",
  python: "bg-blue-500/20 text-blue-200",
  sh: "bg-slate-400/20 text-slate-200",
  bash: "bg-slate-400/20 text-slate-200",
  shell: "bg-slate-400/20 text-slate-200",
};

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf((node as ReactElement<{ children?: ReactNode }>).props.children);
  return "";
}

/**
 * A fenced code block: a dark panel with the language named, one-click copy,
 * and syntax colours. Dark in both themes on purpose; it is the convention
 * students will meet in every editor, and it separates code from prose.
 */
function CodeBlock({ children }: { children: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const child = Children.toArray(children)[0];
  const className = isValidElement(child) ? ((child as ReactElement<{ className?: string }>).props.className ?? "") : "";
  const language = /language-([\w-]+)/.exec(className)?.[1]?.toLowerCase() ?? "text";
  const code = textOf(isValidElement(child) ? (child as ReactElement<{ children?: ReactNode }>).props.children : children).replace(/\n$/, "");
  const tokens = highlight(code, language);

  return (
    <div className="my-4 overflow-hidden rounded-lg border border-slate-700/80 bg-[#0f172a] text-slate-100 shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.04] px-3 py-1.5">
        <span className="flex items-center gap-2">
          <span className="flex gap-1" aria-hidden>
            <span className="size-2.5 rounded-full bg-red-400/80" />
            <span className="size-2.5 rounded-full bg-amber-300/80" />
            <span className="size-2.5 rounded-full bg-emerald-400/80" />
          </span>
          <span
            className={cn(
              "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
              LANGUAGE_TONE[language] ?? "bg-white/10 text-slate-300"
            )}
          >
            {LANGUAGE_LABEL[language] ?? language}
          </span>
        </span>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {
              /* clipboard blocked: the code can still be selected by hand */
            }
          }}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          aria-label={copied ? "Copied" : "Copy code"}
        >
          {copied ? <Check className="size-3.5 text-emerald-300" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="scroll-slim overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed">
        <code>
          {tokens.map((t, i) =>
            t.kind === "plain" ? (
              t.text
            ) : (
              <span key={i} className={TOKEN_CLASS[t.kind]}>
                {t.text}
              </span>
            )
          )}
        </code>
      </pre>
    </div>
  );
}

type MdNode = { type: string; value?: string; children?: MdNode[] };

/**
 * Keeps a single line break as a line break. Text that was typed as plain text
 * (assignment instructions were, before they rendered as Markdown) relies on
 * Enter meaning "new line", which plain Markdown folds into a space.
 */
function remarkLineBreaks() {
  const walk = (node: MdNode) => {
    if (!node.children) return;
    node.children = node.children.flatMap((child): MdNode[] => {
      if (child.type !== "text" || !child.value?.includes("\n")) {
        walk(child);
        return [child];
      }
      return child.value
        .split("\n")
        .flatMap((part, i): MdNode[] => [...(i > 0 ? [{ type: "break" }] : []), ...(part ? [{ type: "text", value: part }] : [])]);
    });
  };
  return (tree: MdNode) => walk(tree);
}

export function SafeMarkdown({ source, className, breaks = false }: { source: string; className?: string; breaks?: boolean }) {
  return (
    <div className={cn("text-[14px] break-words", className)}>
      <ReactMarkdown
        remarkPlugins={breaks ? [remarkGfm, remarkLineBreaks] : [remarkGfm]}
        skipHtml
        urlTransform={urlTransform}
        components={components}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
