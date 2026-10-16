"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Command as CommandPrimitive } from "cmdk";
import {
  ArrowRight,
  CalendarClock,
  ClipboardList,
  Clock,
  Film,
  FolderOpen,
  Loader2,
  Megaphone,
  Search,
  X,
  type AppIcon,
} from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { LruCache, normalizeQuery } from "@/lib/search/client-cache";
import { createSearchHistory, type RecentItem, type RecentQuery } from "@/lib/search/history";
import { formatInZone, viewerTimeZone } from "@/lib/datetime";
import { ToneBadge, ToneIcon } from "@/components/ui/tone";
import { KIND_TONE } from "@/lib/ui/tones";
import { cn } from "@/lib/utils";
import { BookOpen } from "@/components/icons";

type Kind = "class" | "assignment" | "announcement" | "resource" | "media" | "module" | "lesson";
type Result = {
  kind: Kind;
  id: string;
  title: string;
  snippet: string;
  href: string;
  classTitle: string | null;
  startsAt: string | null;
};

/**
 * Every kind of result the index can return. A kind missing here used to mean
 * its results were dropped from the list and, when one came first, the
 * preview pane crashed; course modules (0025) and lessons (0026) are included.
 */
const KIND: Record<Kind, { label: string; group: string; Icon: AppIcon; tone: string }> = {
  lesson: { label: "Lesson", group: "Lessons", Icon: BookOpen, tone: KIND_TONE.lesson },
  module: { label: "Course module", group: "Course", Icon: BookOpen, tone: KIND_TONE.module },
  class: { label: "Class", group: "Classes", Icon: CalendarClock, tone: KIND_TONE.class },
  assignment: { label: "Assignment", group: "Assignments", Icon: ClipboardList, tone: KIND_TONE.assignment },
  announcement: { label: "Announcement", group: "Announcements", Icon: Megaphone, tone: KIND_TONE.announcement },
  resource: { label: "Resource", group: "Resources", Icon: FolderOpen, tone: KIND_TONE.resource },
  media: { label: "Media", group: "Media", Icon: Film, tone: KIND_TONE.media },
};
const ORDER: Kind[] = ["lesson", "module", "class", "assignment", "announcement", "resource", "media"];

// One cache per tab, shared across opens of the palette.
const cache = new LruCache<Result[]>(40, 30_000);

const DEBOUNCE_MS = 180;

/** Renders the ⟦matched⟧ markers from the server as <mark>, never as HTML. */
function Highlighted({ text }: { text: string }) {
  const parts = text.split(/(⟦[^⟧]*⟧)/g).filter(Boolean);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("⟦") ? (
          <mark key={i} className="rounded-sm bg-yellow-200/80 px-0.5 font-medium text-foreground dark:bg-yellow-500/30">
            {p.slice(1, -1)}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        )
      )}
    </>
  );
}

export function SearchPalette({ portalId, slug, portalName }: { portalId: string; slug: string; portalName: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[] | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [selected, setSelected] = useState("");
  const [recentQueries, setRecentQueries] = useState<RecentQuery[]>([]);
  const [recentItems, setRecentItems] = useState<RecentItem[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const history = useMemo(() => createSearchHistory(portalId), [portalId]);

  // ⌘K / Ctrl+K anywhere; "/" when not already typing somewhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen(true);
      } else if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    setRecentQueries(history.queries());
    setRecentItems(history.items());
  }, [open, history]);

  // Debounced, cancellable, cached fetching. A newer keystroke aborts the older
  // request, so a slow response can never overwrite fresher results.
  useEffect(() => {
    const key = normalizeQuery(query);
    abortRef.current?.abort();
    if (!key) {
      setResults(null);
      setStatus("idle");
      return;
    }
    const cached = cache.get(`${portalId}:${key}`);
    if (cached) {
      setResults(cached);
      setStatus("idle");
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    const timer = setTimeout(async () => {
      setStatus("loading");
      try {
        const res = await fetch(`/api/search?portal=${encodeURIComponent(portalId)}&q=${encodeURIComponent(key)}`, {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as { results: Result[] };
        cache.set(`${portalId}:${key}`, body.results);
        if (!controller.signal.aborted) {
          setResults(body.results);
          setStatus("idle");
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") setStatus("error");
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, portalId]);

  const grouped = useMemo(() => {
    const map = new Map<Kind, Result[]>();
    for (const r of results ?? []) map.set(r.kind, [...(map.get(r.kind) ?? []), r]);
    return ORDER.filter((k) => map.has(k)).map((k) => [k, map.get(k)!] as const);
  }, [results]);

  const byValue = useMemo(() => new Map((results ?? []).map((r) => [`${r.kind}:${r.id}`, r])), [results]);
  const preview = byValue.get(selected) ?? (results?.[0] ?? null);

  // Every way of closing clears the palette, so it always reopens fresh on
  // history and quick links rather than on the last query.
  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setResults(null);
    setSelected("");
    setStatus("idle");
  }, []);

  const go = useCallback(
    (href: string, item?: { title: string; kind: string }) => {
      if (query.trim()) history.addQuery(query);
      if (item) history.addItem({ title: item.title, href, kind: item.kind });
      close();
      router.push(href);
    },
    [close, history, query, router]
  );

  const zone = viewerTimeZone();
  const quickLinks = [
    { label: "Course", href: `/p/${slug}/course`, Icon: BookOpen, tone: KIND_TONE.module },
    { label: "Classes", href: `/p/${slug}/classes`, Icon: CalendarClock, tone: KIND_TONE.class },
    { label: "Assignments", href: `/p/${slug}/assignments`, Icon: ClipboardList, tone: KIND_TONE.assignment },
    { label: "Announcements", href: `/p/${slug}/announcements`, Icon: Megaphone, tone: KIND_TONE.announcement },
    { label: "Resources", href: `/p/${slug}/resources`, Icon: FolderOpen, tone: KIND_TONE.resource },
    { label: "Media", href: `/p/${slug}/media`, Icon: Film, tone: KIND_TONE.media },
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-tour="search"
        className="group flex h-10 w-full max-w-xl items-center gap-2.5 rounded-md border bg-card px-3 text-[14px] text-muted-foreground shadow-xs transition-colors hover:border-foreground/20 hover:text-foreground"
        aria-label={`Search ${portalName}`}
      >
        <Search className="size-[18px] shrink-0" aria-hidden />
        <span className="hidden truncate sm:inline">Search for classes, assignments, people…</span>
        <kbd className="ml-auto hidden rounded border bg-muted px-1.5 py-0.5 font-sans text-[12px] text-foreground/70 sm:inline">Ctrl K</kbd>
      </button>

      <Dialog
        open={open}
        onOpenChange={(o) => (o ? setOpen(true) : close())}
      >
        <DialogContent showCloseButton={false} className="top-[10vh] max-h-[80vh] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-[min(56rem,100vw-4rem)]">
          <DialogTitle className="sr-only">Search {portalName}</DialogTitle>
          <DialogDescription className="sr-only">Find classes, assignments, announcements, resources and media.</DialogDescription>
          <CommandPrimitive shouldFilter={false} loop value={selected} onValueChange={setSelected} className="flex min-w-0 flex-col overflow-hidden">
            <div className="flex items-center gap-2 border-b px-3">
              <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <CommandPrimitive.Input
                value={query}
                onValueChange={setQuery}
                placeholder={`Search ${portalName}`}
                maxLength={100}
                className="h-12 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
              />
              {status === "loading" ? <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Searching" /> : null}
              <kbd className="rounded border bg-muted px-1.5 font-mono text-[11px] text-muted-foreground">Esc</kbd>
            </div>

            <div className="flex min-h-64 flex-1 overflow-hidden">
              <CommandPrimitive.List className="scroll-slim min-w-0 flex-1 overflow-y-auto p-2 md:max-w-[55%] md:border-r [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-muted-foreground">
                {!query.trim() ? (
                  <>
                    {recentQueries.length > 0 ? (
                      <CommandPrimitive.Group heading="Recent searches">
                        {recentQueries.map((r) => (
                          <CommandPrimitive.Item
                            key={`q:${r.q}`}
                            value={`q:${r.q}`}
                            onSelect={() => setQuery(r.q)}
                            className="group flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[14px] data-[selected=true]:bg-accent"
                          >
                            <Clock className="size-4 text-muted-foreground" aria-hidden />
                            <span className="min-w-0 flex-1 truncate">{r.q}</span>
                            <button
                              type="button"
                              aria-label={`Remove ${r.q} from history`}
                              onClick={(e) => {
                                e.stopPropagation();
                                history.removeQuery(r.q);
                                setRecentQueries(history.queries());
                              }}
                              className="rounded p-0.5 text-muted-foreground opacity-0 hover:bg-background group-data-[selected=true]:opacity-100"
                            >
                              <X className="size-3.5" aria-hidden />
                            </button>
                          </CommandPrimitive.Item>
                        ))}
                      </CommandPrimitive.Group>
                    ) : null}
                    {recentItems.length > 0 ? (
                      <CommandPrimitive.Group heading="Recently opened">
                        {recentItems.map((r) => {
                          const K = KIND[r.kind as Kind];
                          const Icon = K?.Icon ?? ArrowRight;
                          return (
                            <CommandPrimitive.Item
                              key={`i:${r.href}`}
                              value={`i:${r.href}`}
                              onSelect={() => go(r.href, r)}
                              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[14px] data-[selected=true]:bg-accent"
                            >
                              <ToneIcon icon={Icon} tone={K?.tone ?? KIND_TONE.neutral} size="xs" />
                              <span className="min-w-0 flex-1 truncate">{r.title}</span>
                            </CommandPrimitive.Item>
                          );
                        })}
                      </CommandPrimitive.Group>
                    ) : null}
                    <CommandPrimitive.Group heading="Go to">
                      {quickLinks.map((l) => (
                        <CommandPrimitive.Item
                          key={l.href}
                          value={`go:${l.href}`}
                          onSelect={() => go(l.href)}
                          className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[14px] data-[selected=true]:bg-accent"
                        >
                          <ToneIcon icon={l.Icon} tone={l.tone} size="xs" />
                          {l.label}
                        </CommandPrimitive.Item>
                      ))}
                    </CommandPrimitive.Group>
                  </>
                ) : status === "error" ? (
                  <p className="px-3 py-8 text-center text-[13px] text-muted-foreground">Search isn&apos;t available right now. Try again in a moment.</p>
                ) : results && results.length === 0 ? (
                  <div className="px-3 py-8 text-center text-[13px] text-muted-foreground">
                    <p>No matches for “{query.trim()}”.</p>
                    <p className="mt-1">Try fewer or shorter words — the start of a word is enough.</p>
                  </div>
                ) : (
                  grouped.map(([kind, items]) => (
                    <CommandPrimitive.Group key={kind} heading={KIND[kind].group} className={KIND[kind].tone}>
                      {items.map((r) => {
                        const K = KIND[r.kind];
                        return (
                          <CommandPrimitive.Item
                            key={`${r.kind}:${r.id}`}
                            value={`${r.kind}:${r.id}`}
                            onSelect={() => go(r.href, r)}
                            className={cn(
                              K.tone,
                              "flex cursor-pointer items-start gap-2.5 rounded-md border-l-2 border-transparent px-2 py-2 data-[selected=true]:border-tone-fill data-[selected=true]:bg-tone-soft"
                            )}
                          >
                            <ToneIcon icon={K.Icon} tone={K.tone} size="sm" className="mt-0.5" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[14px] font-medium">{r.title}</span>
                              {r.classTitle || r.snippet ? (
                                <span className="block truncate text-[12px] text-muted-foreground">
                                  {r.classTitle ? `${r.classTitle}${r.snippet ? " · " : ""}` : ""}
                                  <Highlighted text={r.snippet.replace(/\s+/g, " ")} />
                                </span>
                              ) : null}
                            </span>
                          </CommandPrimitive.Item>
                        );
                      })}
                    </CommandPrimitive.Group>
                  ))
                )}
              </CommandPrimitive.List>

              {/* Preview of the highlighted result (larger screens). */}
              <aside className="scroll-slim hidden min-w-0 flex-1 overflow-y-auto p-4 break-words md:block" aria-live="polite">
                {query.trim() && preview ? (
                  <div className={cn("space-y-3", KIND[preview.kind]?.tone)}>
                    {KIND[preview.kind] ? (
                      <ToneBadge tone={KIND[preview.kind].tone} icon={KIND[preview.kind].Icon} solid>
                        {KIND[preview.kind].label}
                      </ToneBadge>
                    ) : null}
                    <h3 className="text-[16px] font-semibold leading-snug">{preview.title}</h3>
                    <dl className="space-y-1 text-[13px]">
                      {preview.classTitle ? (
                        <div className="flex gap-2">
                          <dt className="text-muted-foreground">Class</dt>
                          <dd className="truncate">{preview.classTitle}</dd>
                        </div>
                      ) : null}
                      {preview.startsAt ? (
                        <div className="flex gap-2">
                          <dt className="text-muted-foreground">{preview.kind === "assignment" ? "Due" : "Starts"}</dt>
                          <dd>{formatInZone(preview.startsAt, zone, "full")}</dd>
                        </div>
                      ) : null}
                    </dl>
                    {preview.snippet ? (
                      <p className="text-[13px] leading-relaxed whitespace-pre-line text-foreground/85">
                        <Highlighted text={preview.snippet} />
                      </p>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => go(preview.href, preview)}
                      className="inline-flex items-center gap-1 rounded-md bg-tone-fill px-2.5 py-1 text-[13px] font-semibold text-tone-on-fill hover:opacity-90"
                    >
                      Open <ArrowRight className="size-3.5" aria-hidden />
                    </button>
                  </div>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center text-center text-[13px] text-muted-foreground">
                    <Search className="mb-2 size-5" aria-hidden />
                    <p>Search classes, assignments, announcements, resources and media.</p>
                    <p className="mt-2">
                      <kbd className="rounded border bg-muted px-1 font-mono text-[11px]">↑</kbd>{" "}
                      <kbd className="rounded border bg-muted px-1 font-mono text-[11px]">↓</kbd> to move,{" "}
                      <kbd className="rounded border bg-muted px-1 font-mono text-[11px]">Enter</kbd> to open
                    </p>
                  </div>
                )}
              </aside>
            </div>
          </CommandPrimitive>
        </DialogContent>
      </Dialog>
    </>
  );
}
