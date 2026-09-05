import { describe, it, expect } from "vitest";
import { parseEmbed, isEmbeddable } from "./media-embed";

describe("parseEmbed — YouTube", () => {
  it("accepts watch/short/embed/live/youtu.be and canonicalizes them", () => {
    expect(parseEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ")?.embedUrl).toBe(
      "https://www.youtube.com/embed/dQw4w9WgXcQ"
    );
    expect(parseEmbed("https://youtu.be/dQw4w9WgXcQ")?.id).toBe("dQw4w9WgXcQ");
    expect(parseEmbed("https://www.youtube.com/shorts/dQw4w9WgXcQ")?.id).toBe("dQw4w9WgXcQ");
    expect(parseEmbed("https://www.youtube.com/live/dQw4w9WgXcQ")?.id).toBe("dQw4w9WgXcQ");
    // Already-canonical embed URLs (what we store) must re-parse.
    expect(parseEmbed("https://www.youtube.com/embed/dQw4w9WgXcQ")?.provider).toBe("youtube");
  });

  it("exposes a thumbnail", () => {
    expect(parseEmbed("https://youtu.be/dQw4w9WgXcQ")?.thumbnailUrl).toBe(
      "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"
    );
  });
});

describe("parseEmbed — Google", () => {
  const fileId = "1AbCdEfGhIjKlMnOpQrStUvWxYz01234";

  it("embeds Drive files from every common link shape", () => {
    const expected = `https://drive.google.com/file/d/${fileId}/preview`;
    expect(parseEmbed(`https://drive.google.com/file/d/${fileId}/view?usp=sharing`)?.embedUrl).toBe(expected);
    expect(parseEmbed(`https://drive.google.com/file/d/${fileId}/preview`)?.embedUrl).toBe(expected);
    expect(parseEmbed(`https://drive.google.com/open?id=${fileId}`)?.embedUrl).toBe(expected);
    expect(parseEmbed(`https://drive.google.com/uc?id=${fileId}&export=download`)?.embedUrl).toBe(expected);
  });

  it("embeds a Drive folder as a file grid", () => {
    const parsed = parseEmbed(`https://drive.google.com/drive/folders/${fileId}`);
    expect(parsed?.provider).toBe("google_drive_folder");
    expect(parsed?.embedUrl).toBe(`https://drive.google.com/embeddedfolderview?id=${fileId}#grid`);
  });

  it("embeds Slides, Docs, Sheets and Forms", () => {
    expect(parseEmbed(`https://docs.google.com/presentation/d/${fileId}/edit#slide=id.p1`)?.embedUrl).toBe(
      `https://docs.google.com/presentation/d/${fileId}/embed`
    );
    expect(parseEmbed(`https://docs.google.com/document/d/${fileId}/edit`)?.provider).toBe("google_docs");
    expect(parseEmbed(`https://docs.google.com/spreadsheets/d/${fileId}/edit`)?.provider).toBe("google_sheets");
    expect(parseEmbed(`https://docs.google.com/forms/d/e/${fileId}/viewform`)?.embedUrl).toBe(
      `https://docs.google.com/forms/d/e/${fileId}/viewform?embedded=true`
    );
  });
});

describe("parseEmbed — other providers", () => {
  it("embeds Vimeo, including unlisted privacy hashes", () => {
    expect(parseEmbed("https://vimeo.com/123456789")?.embedUrl).toBe("https://player.vimeo.com/video/123456789");
    expect(parseEmbed("https://vimeo.com/123456789/abc123def4")?.embedUrl).toBe(
      "https://player.vimeo.com/video/123456789?h=abc123def4"
    );
  });

  it("embeds Loom, Dailymotion, Streamable, Canva, Spotify and SoundCloud", () => {
    expect(parseEmbed("https://www.loom.com/share/0123456789abcdef0123")?.embedUrl).toBe(
      "https://www.loom.com/embed/0123456789abcdef0123"
    );
    expect(parseEmbed("https://www.dailymotion.com/video/x8abcde")?.provider).toBe("dailymotion");
    expect(parseEmbed("https://streamable.com/abc123")?.embedUrl).toBe("https://streamable.com/e/abc123");
    expect(parseEmbed("https://www.canva.com/design/DAF123abc/xYz-token/view")?.embedUrl).toBe(
      "https://www.canva.com/design/DAF123abc/xYz-token/view?embed"
    );
    expect(parseEmbed("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT")?.embedUrl).toBe(
      "https://open.spotify.com/embed/track/4cOdK2wGLETKBW3PvgPWqT"
    );
    expect(parseEmbed("https://soundcloud.com/artist/some-track")?.provider).toBe("soundcloud");
  });

  it("renders direct media files natively rather than in an iframe", () => {
    expect(parseEmbed("https://example.edu/lesson.mp4")?.kind).toBe("video");
    expect(parseEmbed("https://example.edu/audio/lecture.mp3")?.kind).toBe("audio");
    expect(parseEmbed("https://example.edu/diagram.png")?.kind).toBe("image");
  });
});

describe("parseEmbed — rejections", () => {
  it("rejects non-https and non-URL input", () => {
    expect(parseEmbed("http://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseEmbed("javascript:alert(1)")).toBeNull();
    expect(parseEmbed("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(parseEmbed("not a url")).toBeNull();
  });

  it("rejects unknown hosts and malformed ids", () => {
    expect(parseEmbed("https://evil.example.com/embed/xyz")).toBeNull();
    expect(parseEmbed("https://youtu.be/")).toBeNull();
    expect(parseEmbed("https://www.youtube.com/watch?v=<script>")).toBeNull();
    expect(parseEmbed("https://vimeo.com/not-a-number")).toBeNull();
  });

  it("never returns an embed URL derived from raw user input for iframe providers", () => {
    const parsed = parseEmbed("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz01234/view?evil=<x>");
    expect(parsed?.embedUrl).not.toContain("evil");
    expect(parsed?.embedUrl).not.toContain("<");
  });

  it("isEmbeddable mirrors parseEmbed", () => {
    expect(isEmbeddable("https://youtu.be/dQw4w9WgXcQ")).toBe(true);
    expect(isEmbeddable("https://example.com/page")).toBe(false);
  });
});
