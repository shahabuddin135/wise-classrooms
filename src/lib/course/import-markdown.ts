/**
 * Turn a course outline written in Markdown into modules.
 *
 * Teachers keep syllabi in all sorts of shapes, so the rules are forgiving but
 * predictable:
 *   * the module heading level is the shallowest level that appears more than
 *     once (usually "##"; "#" when the whole document uses "#" per module);
 *   * a single heading above that level is the course title, and anything
 *     before the first module is the course introduction;
 *   * inside a module, a list that follows a heading or bold line naming
 *     outcomes ("Learning outcomes", "Objectives", "You will learn", "Goals")
 *     becomes the module's outcomes;
 *   * the module's first paragraph is its summary.
 * Nothing is executed or fetched; this is text in, text out. Raw HTML stays
 * literal text because modules are only ever rendered by SafeMarkdown.
 */

export type ImportedModule = {
  title: string;
  summary: string | null;
  body_md: string;
  outcomes: string[];
};

export type ImportedOutline = {
  courseTitle: string | null;
  intro: string;
  modules: ImportedModule[];
  warnings: string[];
};

export const IMPORT_LIMITS = {
  maxChars: 200_000,
  maxModules: 60,
  maxOutcomes: 40,
  maxTitle: 200,
  maxSummary: 600,
  maxBody: 50_000,
  maxIntro: 20_000,
};

const HEADING = /^(#{1,6})\s+(.+?)\s*#*\s*$/;
const OUTCOME_LABEL = /^(?:#{1,6}\s+|\*\*|__)?\s*(learning\s+)?(outcomes?|objectives?|goals?|you\s+will\s+learn|what\s+you(?:'|’)ll\s+learn|by\s+the\s+end[^:]*)\s*:?\s*(?:\*\*|__)?\s*:?\s*$/i;
const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s+(.+)$/;

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** Strip inline Markdown for plain-text fields (titles, summaries, outcomes). */
export function plainText(md: string): string {
  return md
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`~]+/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function importCourseMarkdown(source: string): ImportedOutline {
  const warnings: string[] = [];
  let text = source.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  if (text.length > IMPORT_LIMITS.maxChars) {
    text = text.slice(0, IMPORT_LIMITS.maxChars);
    warnings.push("The outline was very long; only the first 200,000 characters were read.");
  }
  const lines = text.split("\n");

  // Headings outside fenced code blocks.
  const headings: { line: number; level: number; text: string }[] = [];
  let fenced = false;
  lines.forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) return;
    const m = HEADING.exec(line);
    if (m) headings.push({ line: i, level: m[1]!.length, text: plainText(m[2]!) });
  });

  if (headings.length === 0) {
    warnings.push("No headings found. Start each module with a heading like “## Week 1 · Topic”.");
    return { courseTitle: null, intro: clip(text.trim(), IMPORT_LIMITS.maxIntro), modules: [], warnings };
  }

  const counts = new Map<number, number>();
  for (const h of headings) counts.set(h.level, (counts.get(h.level) ?? 0) + 1);
  const repeated = [...counts.entries()].filter(([, n]) => n > 1).map(([level]) => level).sort((a, b) => a - b);
  const moduleLevel = repeated[0] ?? headings[0]!.level;

  const moduleHeadings = headings.filter((h) => h.level === moduleLevel);
  const firstModuleLine = moduleHeadings[0]!.line;
  const titleHeading = headings.find((h) => h.level < moduleLevel && h.line < firstModuleLine) ?? null;

  const introStart = titleHeading ? titleHeading.line + 1 : 0;
  const intro = lines.slice(introStart, firstModuleLine).join("\n").trim();

  let modules: ImportedModule[] = moduleHeadings.map((h, idx) => {
    const end = moduleHeadings[idx + 1]?.line ?? (headings.find((x) => x.line > h.line && x.level < moduleLevel)?.line ?? lines.length);
    const bodyLines = lines.slice(h.line + 1, end);
    return buildModule(h.text, bodyLines);
  });

  if (modules.length > IMPORT_LIMITS.maxModules) {
    warnings.push(`Only the first ${IMPORT_LIMITS.maxModules} modules were kept.`);
    modules = modules.slice(0, IMPORT_LIMITS.maxModules);
  }
  for (const m of modules) {
    if (m.body_md.length >= IMPORT_LIMITS.maxBody) warnings.push(`“${m.title}” was shortened to fit.`);
  }

  return {
    courseTitle: titleHeading ? clip(titleHeading.text, IMPORT_LIMITS.maxTitle) : null,
    intro: clip(intro, IMPORT_LIMITS.maxIntro),
    modules,
    warnings,
  };
}

function buildModule(rawTitle: string, bodyLines: string[]): ImportedModule {
  const outcomes: string[] = [];
  let collecting = false;
  let fenced = false;
  for (const line of bodyLines) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) {
      collecting = false;
      continue;
    }
    if (OUTCOME_LABEL.test(line.trim())) {
      collecting = true;
      continue;
    }
    if (!collecting) continue;
    const item = LIST_ITEM.exec(line);
    if (item) {
      const t = plainText(item[1]!);
      if (t) outcomes.push(clip(t, 300));
    } else if (line.trim() === "") {
      continue;
    } else {
      collecting = false;
    }
  }

  const body = bodyLines.join("\n").trim();
  // First paragraph that isn't a heading, list or code: the summary.
  const paragraphs = body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const first = paragraphs.find((p) => !/^(#{1,6}\s|[-*+]\s|\d+[.)]\s|```|~~~|>|\|)/.test(p) && !OUTCOME_LABEL.test(p));
  const summary = first ? clip(plainText(first), IMPORT_LIMITS.maxSummary) : null;

  return {
    title: clip(rawTitle || "Untitled module", IMPORT_LIMITS.maxTitle),
    summary: summary || null,
    body_md: clip(body, IMPORT_LIMITS.maxBody),
    outcomes: outcomes.slice(0, IMPORT_LIMITS.maxOutcomes),
  };
}
