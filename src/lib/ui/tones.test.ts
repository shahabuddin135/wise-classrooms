import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { highlight } from "./highlight";
import { KIND_TONE, SECTION_TONE, TONE, personTone, worldTone } from "./tones";

const ROLES = Object.values(TONE) as string[];

/** Every source file under src, for checks that must hold app-wide. */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(p);
    return /.(tsx?|css)$/.test(e.name) && !/.test./.test(e.name) ? [p] : [];
  });
}

describe("tones", () => {
  it("has six roles, each defined in globals.css", () => {
    expect(ROLES).toEqual(["tone-brand", "tone-neutral", "tone-success", "tone-warning", "tone-danger", "tone-gold"]);
    const css = readFileSync(join(__dirname, "../../app/globals.css"), "utf8");
    for (const role of ROLES) expect(css).toContain(`@utility ${role} {`);
  });

  it("gives every section and kind one of the roles", () => {
    for (const tone of [...Object.values(SECTION_TONE), ...Object.values(KIND_TONE)]) expect(ROLES).toContain(tone);
  });

  it("keeps kinds neutral: only XP has a colour of its own", () => {
    const coloured = Object.entries(KIND_TONE).filter(([, t]) => t !== TONE.neutral);
    expect(coloured).toEqual([["xp", TONE.gold]]);
  });

  it("no longer paints each world or person a different hue", () => {
    expect(new Set([1, 2, 3, 10, 11].map(worldTone))).toEqual(new Set([TONE.brand]));
    expect(new Set(["ayesha", "bilal", "sana"].map(personTone))).toEqual(new Set([TONE.neutral]));
  });

  it("uses no tone outside the palette anywhere in the app", () => {
    // A bare tone class (not bg-tone-soft or --tone-h) must be one of the roles.
    const stray: string[] = [];
    for (const file of sourceFiles(join(__dirname, "../.."))) {
      const text = readFileSync(file, "utf8");
      for (const m of text.matchAll(/(?<![w-])tone-([a-z0-9]+)(?![w-])/g)) {
        if (!ROLES.includes(m[0])) stray.push(`${file.split(/[\/]src[\/]/)[1]}: ${m[0]}`);
      }
    }
    expect(stray).toEqual([]);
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

  it("colours Python keywords, strings, calls and comments", () => {
    const out = kinds(
      'from hashlib import sha256\n# check it\nif sha256(pw.encode()).hexdigest() == users[name]:\n    print(f"Welcome, {name}")\nelif uniform:\n    pass',
      "python"
    );
    expect(out).toContain("keyword:from");
    expect(out).toContain("keyword:import");
    expect(out).toContain("comment:# check it");
    expect(out).toContain("fn:sha256");
    expect(out).toContain("fn:hexdigest");
    expect(out).toContain('string:f"Welcome, {name}"');
    expect(out).toContain("keyword:elif");
    expect(out).toContain("keyword:pass");
    // "for" and "or" sit inside "uniform"; a name is never split into a keyword.
    expect(out).not.toContain("keyword:for");
    expect(out).not.toContain("keyword:or");
  });

  it("colours Python triple-quoted strings across lines", () => {
    expect(kinds('"""line one\nline two"""\nx = 1', "py")).toEqual(['string:"""line one\nline two"""', "number:1"]);
  });

  it("keeps every character, in order", () => {
    const code = 'const a = "x"; /* c */ fn(1)\n<div class="y">z</div>';
    for (const lang of ["js", "html", "css", "json", "sql", "python", "sh"]) {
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
