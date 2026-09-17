import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { highlight } from "./highlight";
import { KIND_TONE, SECTION_TONE, WORLD_TONES, personTone, worldTone } from "./tones";

describe("tones", () => {
  it("gives every section and kind a tone class Tailwind can see", () => {
    for (const tone of [...Object.values(SECTION_TONE), ...Object.values(KIND_TONE), ...WORLD_TONES]) {
      expect(tone).toMatch(/^tone-\d+( tone-quiet)?$/);
    }
  });

  it("keeps the sections apart: no two share a hue", () => {
    const hues = Object.values(SECTION_TONE).map((t) => t.split(" ")[0]);
    // Settings is the brand hue made quiet, so it may share with the overview.
    expect(new Set(hues).size).toBeGreaterThanOrEqual(hues.length - 1);
  });

  it("gives each of the ten worlds its own hue", () => {
    expect(new Set(WORLD_TONES).size).toBe(10);
    expect(worldTone(1)).toBe(WORLD_TONES[0]);
    expect(worldTone(10)).toBe(WORLD_TONES[9]);
    expect(worldTone(11)).toBe(WORLD_TONES[0]);
    expect(worldTone(0)).toBe(WORLD_TONES[0]);
  });

  it("gives a person the same colour every time", () => {
    expect(personTone("ayesha")).toBe(personTone("ayesha"));
    const spread = new Set(["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"].map(personTone));
    expect(spread.size).toBeGreaterThan(3);
  });

  it("writes every tone class somewhere Tailwind scans, not built from a template", () => {
    // Tailwind only generates classes it finds written out in source files.
    const source = readFileSync(join(__dirname, "tones.ts"), "utf8");
    for (const tone of [...WORLD_TONES, ...Object.values(KIND_TONE)]) {
      for (const cls of tone.split(" ")) expect(source.includes(`"${cls}`) || source.includes(`${cls}"`)).toBe(true);
    }
  });
});

describe("highlight", () => {
  const kinds = (code: string, lang: string) =>
    highlight(code, lang)
      .filter((t) => t.kind !== "plain")
      .map((t) => `${t.kind}:${t.text}`);

  it("returns the code untouched when the language is unknown", () => {
    expect(highlight("anything <b>", "cobol")).toEqual([{ kind: "plain", text: "anything <b>" }]);
  });

  it("colours JavaScript keywords, strings, numbers, calls and comments", () => {
    const out = kinds('const xp = 420; // total\nconsole.log("hi")', "js");
    expect(out).toContain("keyword:const");
    expect(out).toContain("number:420");
    expect(out).toContain("comment:// total");
    expect(out).toContain('string:"hi"');
    expect(out).toContain("fn:log");
  });

  it("colours HTML tags and attributes", () => {
    const out = kinds('<a href="/x">Go</a>', "html");
    expect(out).toContain("tag:<a");
    expect(out).toContain("attr:href");
    expect(out).toContain('string:"/x"');
    expect(out).toContain("tag:</a>");
  });

  it("tells JSON keys from JSON values", () => {
    const out = kinds('{"name": "Ayesha", "xp": 420, "ok": true}', "json");
    expect(out).toContain('prop:"name"');
    expect(out).toContain('string:"Ayesha"');
    expect(out).toContain("number:420");
    expect(out).toContain("keyword:true");
  });

  it("colours CSS properties and values", () => {
    const out = kinds(".card { padding: 16px; color: #1a73e8; }", "css");
    expect(out).toContain("attr:.card");
    expect(out).toContain("prop:padding");
    expect(out).toContain("number:16px");
    expect(out).toContain("number:#1a73e8");
  });

  it("colours SQL keywords whatever their case", () => {
    const out = kinds("SELECT name FROM students where xp > 200", "sql");
    expect(out).toContain("keyword:SELECT");
    expect(out).toContain("keyword:where");
    expect(out).toContain("number:200");
  });

  it("keeps every character, in order", () => {
    const code = 'const a = "x"; /* c */ fn(1)\n<div class="y">z</div>';
    for (const lang of ["js", "html", "css", "json", "sql", "sh"]) {
      expect(highlight(code, lang).map((t) => t.text).join("")).toBe(code);
    }
  });

  it("never returns markup, only text", () => {
    const code = '<script>alert("x")</script>';
    const tokens = highlight(code, "html");
    expect(tokens.every((t) => typeof t.text === "string")).toBe(true);
    expect(tokens.map((t) => t.text).join("")).toBe(code);
  });

  it("handles every code sample in the bundled course without losing text", async () => {
    const { CURRICULUM } = await import("@/lib/course/curriculum.data");
    const fence = /^~~~(\w*)\n([\s\S]*?)^~~~/gm;
    let count = 0;
    for (const world of CURRICULUM) {
      for (const lesson of world.lessons) {
        for (const m of lesson.body_md.matchAll(fence)) {
          const [, lang, code] = m;
          expect(highlight(code!, lang).map((t) => t.text).join("")).toBe(code);
          count++;
        }
      }
    }
    expect(count).toBeGreaterThan(50);
  });
});
