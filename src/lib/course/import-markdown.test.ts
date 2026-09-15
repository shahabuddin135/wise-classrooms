import { describe, expect, it } from "vitest";
import { importCourseMarkdown, plainText } from "./import-markdown";

const OUTLINE = `# Voyagers Academy · Agentic AI Foundations

A 15-week course from web basics to building AI agents.

## Week 1 · Web foundations

How the web works, and your first page.

### Learning outcomes
- Explain what happens when you open a URL
- Build a page with **semantic** HTML
- Style it with [CSS](https://example.com/css)

### Practice
Build a profile card.

## Week 2 · Python basics

Variables, types and control flow.

**You will learn:**
1. Write and run a Python script
2. Use lists and dictionaries

\`\`\`python
# not a heading
print("hi")
\`\`\`

## Week 3 · APIs
`;

describe("importCourseMarkdown", () => {
  it("reads title, intro, modules, summaries and outcomes", () => {
    const r = importCourseMarkdown(OUTLINE);
    expect(r.courseTitle).toBe("Voyagers Academy · Agentic AI Foundations");
    expect(r.intro).toBe("A 15-week course from web basics to building AI agents.");
    expect(r.modules.map((m) => m.title)).toEqual(["Week 1 · Web foundations", "Week 2 · Python basics", "Week 3 · APIs"]);
    expect(r.modules[0]!.summary).toBe("How the web works, and your first page.");
    expect(r.modules[0]!.outcomes).toEqual([
      "Explain what happens when you open a URL",
      "Build a page with semantic HTML",
      "Style it with CSS",
    ]);
    expect(r.modules[1]!.outcomes).toEqual(["Write and run a Python script", "Use lists and dictionaries"]);
    expect(r.modules[0]!.body_md).toContain("### Practice");
    expect(r.modules[2]!.summary).toBeNull();
    expect(r.warnings).toEqual([]);
  });

  it("ignores headings inside code blocks", () => {
    const r = importCourseMarkdown(OUTLINE);
    expect(r.modules).toHaveLength(3);
    expect(r.modules[1]!.body_md).toContain("# not a heading");
  });

  it("uses # as the module level when every module is a top heading", () => {
    const r = importCourseMarkdown("# Module A\nAbout A\n\n# Module B\nAbout B\n");
    expect(r.courseTitle).toBeNull();
    expect(r.modules.map((m) => m.title)).toEqual(["Module A", "Module B"]);
  });

  it("handles Windows line endings, a BOM and no headings", () => {
    const r = importCourseMarkdown("﻿## One\r\nFirst\r\n\r\n## Two\r\nSecond\r\n");
    expect(r.modules.map((m) => m.summary)).toEqual(["First", "Second"]);
    const none = importCourseMarkdown("Just some notes with no structure.");
    expect(none.modules).toEqual([]);
    expect(none.warnings[0]).toMatch(/No headings/);
  });

  it("keeps raw HTML as text for the safe renderer and strips it from plain fields", () => {
    const r = importCourseMarkdown("## <img src=x onerror=alert(1)>Week 1\n<script>alert(1)</script> Intro text\n");
    expect(r.modules[0]!.title).toBe("Week 1");
    expect(r.modules[0]!.summary).toBe("alert(1) Intro text");
    expect(r.modules[0]!.body_md).toContain("<script>");
  });

  it("caps modules and reports it", () => {
    const md = Array.from({ length: 70 }, (_, i) => `## Module ${i + 1}\nText`).join("\n\n");
    const r = importCourseMarkdown(md);
    expect(r.modules).toHaveLength(60);
    expect(r.warnings.join(" ")).toMatch(/first 60 modules/);
  });

  it("plainText strips inline Markdown", () => {
    expect(plainText("**Bold** and `code` and [link](http://x) ![img](y)")).toBe("Bold and code and link img");
  });
});
