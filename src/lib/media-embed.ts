/**
 * Embed allowlist (D13, extended).
 *
 * We never store or render user-supplied iframe HTML. A pasted link is parsed
 * down to a provider + an opaque id, and the embed URL is **rebuilt by us** from
 * a fixed template. Anything that doesn't match a known provider is rejected and
 * the caller falls back to a plain "open link" card.
 *
 * Adding a provider means adding a parser here and nothing else — the renderer,
 * the validation schema, and the teacher form all read from this module.
 */

export type EmbedProvider =
  | "youtube"
  | "google_drive"
  | "google_drive_folder"
  | "google_docs"
  | "google_slides"
  | "google_sheets"
  | "google_forms"
  | "vimeo"
  | "loom"
  | "dailymotion"
  | "streamable"
  | "canva"
  | "spotify"
  | "soundcloud"
  | "video_file"
  | "audio_file"
  | "image_file";

/** How the renderer should present it. */
export type EmbedKind = "iframe" | "video" | "audio" | "image";

export type ParsedEmbed = {
  provider: EmbedProvider;
  /** Human label for the "Open in …" affordance and the provider chip. */
  providerLabel: string;
  kind: EmbedKind;
  /** Built by us from a fixed template — never echoed back from user input. */
  embedUrl: string;
  /** Canonical page to open in a new tab, when it differs from the embed URL. */
  sourceUrl: string;
  /** Predictable poster image, where the provider exposes one. */
  thumbnailUrl: string | null;
  /** Layout hint for the container. */
  aspect: "video" | "tall" | "auto";
  id: string | null;
};

const ID = /^[A-Za-z0-9_-]{4,128}$/;
const DIGITS = /^\d{4,15}$/;
const HEX = /^[a-f0-9]{16,64}$/i;

const VIDEO_EXT = /\.(mp4|webm|ogv|mov|m4v)$/i;
const AUDIO_EXT = /\.(mp3|wav|ogg|oga|m4a|aac|flac)$/i;
const IMAGE_EXT = /\.(jpe?g|png|gif|webp|avif|bmp)$/i;

function seg(u: URL, i: number): string | null {
  const parts = u.pathname.split("/").filter(Boolean);
  return parts[i] ?? null;
}

function make(
  provider: EmbedProvider,
  providerLabel: string,
  kind: EmbedKind,
  embedUrl: string,
  extra: Partial<Pick<ParsedEmbed, "sourceUrl" | "thumbnailUrl" | "aspect" | "id">> = {}
): ParsedEmbed {
  return {
    provider,
    providerLabel,
    kind,
    embedUrl,
    sourceUrl: extra.sourceUrl ?? embedUrl,
    thumbnailUrl: extra.thumbnailUrl ?? null,
    aspect: extra.aspect ?? "video",
    id: extra.id ?? null,
  };
}

// ---------------------------------------------------------------------------
// Provider parsers — each takes a normalized URL and returns null if it isn't a
// match. Order matters only for hosts that could overlap; they don't today.
// ---------------------------------------------------------------------------

function parseYouTube(u: URL, host: string): ParsedEmbed | null {
  let id: string | null = null;
  if (host === "youtu.be") id = seg(u, 0);
  else if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v");
    else if (u.pathname.startsWith("/embed/")) id = seg(u, 1);
    else if (u.pathname.startsWith("/shorts/")) id = seg(u, 1);
    else if (u.pathname.startsWith("/live/")) id = seg(u, 1);
  }
  if (!id || !/^[A-Za-z0-9_-]{6,20}$/.test(id)) return null;
  return make("youtube", "YouTube", "iframe", `https://www.youtube.com/embed/${id}`, {
    sourceUrl: `https://www.youtube.com/watch?v=${id}`,
    thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    id,
  });
}

function parseGoogleDrive(u: URL, host: string): ParsedEmbed | null {
  if (host !== "drive.google.com") return null;

  // A shared folder of class materials embeds as a file grid.
  if (u.pathname.startsWith("/drive/folders/") || u.pathname.startsWith("/folderview")) {
    const id = u.pathname.startsWith("/drive/folders/") ? seg(u, 2) : u.searchParams.get("id");
    if (!id || !ID.test(id)) return null;
    return make(
      "google_drive_folder",
      "Google Drive folder",
      "iframe",
      `https://drive.google.com/embeddedfolderview?id=${id}#grid`,
      { sourceUrl: `https://drive.google.com/drive/folders/${id}`, aspect: "tall", id }
    );
  }

  // /file/d/<id>/view · /file/d/<id>/preview · /open?id= · /uc?id=
  let id: string | null = null;
  if (u.pathname.startsWith("/file/d/")) id = seg(u, 2);
  else if (u.pathname === "/open" || u.pathname === "/uc" || u.pathname === "/thumbnail") {
    id = u.searchParams.get("id");
  }
  if (!id || !ID.test(id)) return null;
  return make("google_drive", "Google Drive", "iframe", `https://drive.google.com/file/d/${id}/preview`, {
    sourceUrl: `https://drive.google.com/file/d/${id}/view`,
    thumbnailUrl: `https://drive.google.com/thumbnail?id=${id}&sz=w640`,
    id,
  });
}

function parseGoogleDocs(u: URL, host: string): ParsedEmbed | null {
  if (host !== "docs.google.com") return null;
  const kind = seg(u, 0); // document | presentation | spreadsheets | forms

  if (kind === "forms") {
    // Forms use /forms/d/e/<long-id>/viewform for the public link.
    const id = seg(u, 1) === "d" && seg(u, 2) === "e" ? seg(u, 3) : seg(u, 2);
    if (!id || !ID.test(id)) return null;
    const base = seg(u, 2) === "e" ? `https://docs.google.com/forms/d/e/${id}` : `https://docs.google.com/forms/d/${id}`;
    return make("google_forms", "Google Form", "iframe", `${base}/viewform?embedded=true`, {
      sourceUrl: `${base}/viewform`,
      aspect: "tall",
      id,
    });
  }

  if (seg(u, 1) !== "d") return null;
  const id = seg(u, 2);
  if (!id || !ID.test(id)) return null;

  if (kind === "presentation") {
    return make(
      "google_slides",
      "Google Slides",
      "iframe",
      `https://docs.google.com/presentation/d/${id}/embed`,
      { sourceUrl: `https://docs.google.com/presentation/d/${id}/view`, id }
    );
  }
  if (kind === "document") {
    return make("google_docs", "Google Doc", "iframe", `https://docs.google.com/document/d/${id}/preview`, {
      sourceUrl: `https://docs.google.com/document/d/${id}/view`,
      aspect: "tall",
      id,
    });
  }
  if (kind === "spreadsheets") {
    return make(
      "google_sheets",
      "Google Sheet",
      "iframe",
      `https://docs.google.com/spreadsheets/d/${id}/preview`,
      { sourceUrl: `https://docs.google.com/spreadsheets/d/${id}/view`, aspect: "tall", id }
    );
  }
  return null;
}

function parseVimeo(u: URL, host: string): ParsedEmbed | null {
  if (host === "player.vimeo.com") {
    const id = u.pathname.startsWith("/video/") ? seg(u, 1) : null;
    if (!id || !DIGITS.test(id)) return null;
    const h = u.searchParams.get("h");
    const query = h && ID.test(h) ? `?h=${h}` : "";
    return make("vimeo", "Vimeo", "iframe", `https://player.vimeo.com/video/${id}${query}`, {
      sourceUrl: `https://vimeo.com/${id}`,
      id,
    });
  }
  if (host !== "vimeo.com") return null;
  const id = seg(u, 0);
  if (!id || !DIGITS.test(id)) return null;
  // Unlisted videos carry a privacy hash as the second segment.
  const hash = seg(u, 1);
  const query = hash && ID.test(hash) ? `?h=${hash}` : "";
  return make("vimeo", "Vimeo", "iframe", `https://player.vimeo.com/video/${id}${query}`, {
    sourceUrl: u.toString(),
    id,
  });
}

function parseLoom(u: URL, host: string): ParsedEmbed | null {
  if (host !== "loom.com" && host !== "www.loom.com") return null;
  const id = u.pathname.startsWith("/share/") || u.pathname.startsWith("/embed/") ? seg(u, 1) : null;
  if (!id || !HEX.test(id)) return null;
  return make("loom", "Loom", "iframe", `https://www.loom.com/embed/${id}`, {
    sourceUrl: `https://www.loom.com/share/${id}`,
    id,
  });
}

function parseDailymotion(u: URL, host: string): ParsedEmbed | null {
  let id: string | null = null;
  if (host === "dai.ly") id = seg(u, 0);
  else if (host === "dailymotion.com") id = u.pathname.startsWith("/video/") ? seg(u, 1) : null;
  if (!id || !/^[A-Za-z0-9]{5,20}$/.test(id)) return null;
  return make("dailymotion", "Dailymotion", "iframe", `https://www.dailymotion.com/embed/video/${id}`, {
    sourceUrl: `https://www.dailymotion.com/video/${id}`,
    id,
  });
}

function parseStreamable(u: URL, host: string): ParsedEmbed | null {
  if (host !== "streamable.com") return null;
  const id = u.pathname.startsWith("/e/") ? seg(u, 1) : seg(u, 0);
  if (!id || !/^[a-z0-9]{4,12}$/i.test(id)) return null;
  return make("streamable", "Streamable", "iframe", `https://streamable.com/e/${id}`, {
    sourceUrl: `https://streamable.com/${id}`,
    id,
  });
}

function parseCanva(u: URL, host: string): ParsedEmbed | null {
  if (host !== "canva.com") return null;
  if (seg(u, 0) !== "design") return null;
  const id = seg(u, 1);
  const token = seg(u, 2);
  if (!id || !ID.test(id) || !token || !ID.test(token)) return null;
  return make("canva", "Canva", "iframe", `https://www.canva.com/design/${id}/${token}/view?embed`, {
    sourceUrl: `https://www.canva.com/design/${id}/${token}/view`,
    id,
  });
}

function parseSpotify(u: URL, host: string): ParsedEmbed | null {
  if (host !== "open.spotify.com") return null;
  const type = seg(u, 0);
  const id = seg(u, 1);
  if (!type || !["track", "album", "playlist", "episode", "show"].includes(type)) return null;
  if (!id || !ID.test(id)) return null;
  return make("spotify", "Spotify", "iframe", `https://open.spotify.com/embed/${type}/${id}`, {
    sourceUrl: `https://open.spotify.com/${type}/${id}`,
    aspect: "auto",
    id,
  });
}

function parseSoundCloud(u: URL, host: string): ParsedEmbed | null {
  if (host !== "soundcloud.com") return null;
  const user = seg(u, 0);
  const track = seg(u, 1);
  if (!user || !/^[a-z0-9_-]{2,60}$/i.test(user)) return null;
  if (!track || !/^[a-z0-9_-]{2,120}$/i.test(track)) return null;
  const canonical = `https://soundcloud.com/${user}/${track}`;
  return make(
    "soundcloud",
    "SoundCloud",
    "iframe",
    `https://w.soundcloud.com/player/?url=${encodeURIComponent(canonical)}&color=%231a73e8&visual=true`,
    { sourceUrl: canonical, aspect: "auto", id: track }
  );
}

/** A link that points straight at a media file we can render natively. */
function parseDirectFile(u: URL): ParsedEmbed | null {
  const path = u.pathname;
  const name = decodeURIComponent(path.split("/").pop() ?? "");
  if (VIDEO_EXT.test(path)) {
    return make("video_file", "Video file", "video", u.toString(), { sourceUrl: u.toString(), id: name });
  }
  if (AUDIO_EXT.test(path)) {
    return make("audio_file", "Audio file", "audio", u.toString(), {
      sourceUrl: u.toString(),
      aspect: "auto",
      id: name,
    });
  }
  if (IMAGE_EXT.test(path)) {
    return make("image_file", "Image", "image", u.toString(), {
      sourceUrl: u.toString(),
      thumbnailUrl: u.toString(),
      aspect: "auto",
      id: name,
    });
  }
  return null;
}

const PARSERS = [
  parseYouTube,
  parseGoogleDrive,
  parseGoogleDocs,
  parseVimeo,
  parseLoom,
  parseDailymotion,
  parseStreamable,
  parseCanva,
  parseSpotify,
  parseSoundCloud,
] as const;

/**
 * Parse a pasted link into a safe, canonical embed. Returns null when the link
 * isn't on the allowlist — callers must then render a plain link, never an
 * iframe.
 */
export function parseEmbed(url: string): ParsedEmbed | null {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  // https only: an http embed would be blocked as mixed content anyway, and
  // anything else (javascript:, data:) is an attack surface.
  if (u.protocol !== "https:") return null;

  const host = u.hostname.replace(/^www\./, "").toLowerCase();
  for (const parse of PARSERS) {
    const hit = parse(u, host);
    if (hit) return hit;
  }
  // Last resort: a direct file on any https host (e.g. a school's own server).
  return parseDirectFile(u);
}

/** Is this link embeddable at all? Used by forms for instant feedback. */
export function isEmbeddable(url: string): boolean {
  return parseEmbed(url) !== null;
}

/** Human list for the "what can I paste?" hint under the link field. */
export const SUPPORTED_EMBED_SOURCES = [
  "YouTube",
  "Google Drive (files & folders)",
  "Google Slides, Docs, Sheets & Forms",
  "Vimeo",
  "Loom",
  "Dailymotion",
  "Streamable",
  "Canva",
  "Spotify",
  "SoundCloud",
  "Direct video, audio & image links",
] as const;
