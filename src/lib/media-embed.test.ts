import { describe, it, expect } from "vitest";
import { parseEmbed } from "./media-embed";

describe("parseEmbed (allowlist)", () => {
  it("accepts youtube watch/short/embed URLs and canonicalizes them", () => {
    const a = parseEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(a?.embedUrl).toBe("https://www.youtube.com/embed/dQw4w9WgXcQ");
    expect(parseEmbed("https://youtu.be/dQw4w9WgXcQ")?.videoId).toBe("dQw4w9WgXcQ");
    expect(parseEmbed("https://www.youtube.com/shorts/dQw4w9WgXcQ")?.videoId).toBe("dQw4w9WgXcQ");
  });

  it("rejects non-allowlisted hosts and non-https", () => {
    expect(parseEmbed("https://vimeo.com/12345")).toBeNull();
    expect(parseEmbed("http://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseEmbed("javascript:alert(1)")).toBeNull();
    expect(parseEmbed("not a url")).toBeNull();
  });

  it("rejects malformed video ids", () => {
    expect(parseEmbed("https://youtu.be/")).toBeNull();
    expect(parseEmbed("https://www.youtube.com/watch?v=<script>")).toBeNull();
  });
});
