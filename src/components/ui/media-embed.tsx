"use client";

import { useState } from "react";
import { Play, ExternalLink, FileText, Music, Film, ImageIcon } from "@/components/icons";
import { parseEmbed, type ParsedEmbed } from "@/lib/media-embed";
import { cn } from "@/lib/utils";

/**
 * Renders any allowlisted media link.
 *
 * Iframes are **facaded**: we paint a poster and a play button, and only insert
 * the real iframe once someone taps it. A class page with six videos would
 * otherwise pull several megabytes of third-party player before a student reads
 * a single word — the exact thing that makes this app unusable on the cheap
 * Android it's built for. Native <video>/<audio> use `preload="none"` for the
 * same reason.
 *
 * The URL is always re-parsed here, so even a row written before a provider was
 * allowlisted renders safely (or degrades to a plain link).
 */

const PROVIDER_ICON = {
  document: FileText,
  audio: Music,
  video: Film,
  image: ImageIcon,
} as const;

function providerIcon(parsed: ParsedEmbed) {
  if (parsed.kind === "audio") return PROVIDER_ICON.audio;
  if (parsed.kind === "image") return PROVIDER_ICON.image;
  if (parsed.aspect === "tall") return PROVIDER_ICON.document;
  return PROVIDER_ICON.video;
}

function frameClass(parsed: ParsedEmbed): string {
  if (parsed.aspect === "tall") return "h-[min(70vh,520px)] w-full";
  if (parsed.aspect === "auto") return "h-[172px] w-full";
  return "aspect-video w-full";
}

/** A tidy fallback when the link isn't embeddable — never an iframe. */
function LinkCard({ url, title }: { url: string; title: string }) {
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    host = "link";
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="flex min-h-[88px] items-center gap-3 rounded-xl border bg-muted/50 p-4 transition-colors hover:bg-muted"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground">
        <ExternalLink className="h-4 w-4" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">Open on {host}</span>
      </span>
    </a>
  );
}

export function MediaEmbed({
  url,
  title,
  poster,
  className,
  /** Start with the real player already mounted (used inside a lightbox). */
  autoActivate = false,
}: {
  url: string | null | undefined;
  title: string;
  poster?: string | null;
  className?: string;
  autoActivate?: boolean;
}) {
  const [active, setActive] = useState(autoActivate);
  const parsed = url ? parseEmbed(url) : null;

  if (!url) return null;
  if (!parsed) return <LinkCard url={url} title={title} />;

  // --- Native elements: no third-party code, so render them directly. ------
  if (parsed.kind === "video") {
    return (
      <video
        controls
        preload="none"
        poster={poster ?? undefined}
        className={cn("aspect-video w-full bg-black", className)}
        aria-label={title}
      >
        <source src={parsed.embedUrl} />
        Your browser can&apos;t play this video.{" "}
        <a href={parsed.sourceUrl} target="_blank" rel="noopener noreferrer">
          Open it directly
        </a>
        .
      </video>
    );
  }

  if (parsed.kind === "audio") {
    return (
      <div className={cn("flex items-center bg-muted/60 p-3", className)}>
        <audio controls preload="none" className="w-full" aria-label={title}>
          <source src={parsed.embedUrl} />
        </audio>
      </div>
    );
  }

  if (parsed.kind === "image") {
    return (
      <a
        href={parsed.sourceUrl}
        target="_blank"
        rel="noopener noreferrer nofollow"
        aria-label={`View ${title} full size (opens in a new tab)`}
        className={cn("group relative block overflow-hidden", className)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={parsed.embedUrl}
          alt={title}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="aspect-video w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </a>
    );
  }

  // --- Iframe providers: facade first, real player on demand. --------------
  if (active) {
    return (
      <iframe
        src={parsed.embedUrl}
        title={title}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        className={cn(frameClass(parsed), "border-0 bg-black", className)}
      />
    );
  }

  const Icon = providerIcon(parsed);
  const thumb = poster ?? parsed.thumbnailUrl;
  const verb = parsed.aspect === "tall" ? "Open" : "Play";

  return (
    <button
      type="button"
      onClick={() => setActive(true)}
      aria-label={`${verb} ${title} (${parsed.providerLabel})`}
      className={cn(
        "group relative block w-full overflow-hidden bg-muted text-left",
        frameClass(parsed),
        className
      )}
    >
      {thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumb}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <span
          aria-hidden
          className="absolute inset-0 bg-linear-to-br from-primary-soft via-muted to-card"
        />
      )}
      {/* Scrim keeps the play button and label legible on any poster. */}
      <span
        aria-hidden
        className="absolute inset-0 bg-linear-to-t from-black/70 via-black/15 to-black/20 transition-colors group-hover:from-black/75"
      />
      <span
        aria-hidden
        className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-primary shadow-elev2 transition-transform duration-200 group-hover:scale-110 group-active:scale-95"
      >
        {parsed.aspect === "tall" ? (
          <Icon className="h-6 w-6" />
        ) : (
          <Play className="ml-0.5 h-6 w-6 fill-current" />
        )}
      </span>
      <span className="absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
        <Icon className="h-3 w-3" aria-hidden />
        {parsed.providerLabel}
      </span>
    </button>
  );
}

/** "Open on YouTube" style link shown under an embed. */
export function MediaSourceLink({ url, className }: { url: string; className?: string }) {
  const parsed = parseEmbed(url);
  if (!parsed) return null;
  return (
    <a
      href={parsed.sourceUrl}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className={cn(
        "inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline",
        className
      )}
    >
      Open on {parsed.providerLabel}
      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
    </a>
  );
}
