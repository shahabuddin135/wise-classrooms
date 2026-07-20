/**
 * Embed allowlist (D13). Only YouTube is accepted for the first release. We parse
 * the URL to a canonical embed form and store that — never raw user iframe HTML.
 */
export type ParsedEmbed = {
  provider: "youtube";
  videoId: string;
  embedUrl: string;
  thumbnailUrl: string;
};

export function parseEmbed(url: string): ParsedEmbed | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;

  const host = u.hostname.replace(/^www\./, "");
  let id: string | null = null;

  if (host === "youtu.be") {
    id = u.pathname.slice(1) || null;
  } else if (host === "youtube.com" || host === "m.youtube.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v");
    else if (u.pathname.startsWith("/embed/")) id = u.pathname.split("/")[2] ?? null;
    else if (u.pathname.startsWith("/shorts/")) id = u.pathname.split("/")[2] ?? null;
  }

  if (!id || !/^[A-Za-z0-9_-]{6,20}$/.test(id)) return null;
  return {
    provider: "youtube",
    videoId: id,
    embedUrl: `https://www.youtube.com/embed/${id}`,
    thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  };
}
