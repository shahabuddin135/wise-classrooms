import { formatInZone, zoneLabel } from "@/lib/datetime";

/**
 * The one part of the prompt that is allowed to change.
 *
 * Everything the model needs that varies (which classroom, its time zone, what
 * time it is there, what the teacher has just approved) goes in a short block
 * at the top of the LATEST user message, and nowhere else. The system prompt
 * and the tool definitions in front of it stay byte-identical for every person
 * in a role, which is what lets the provider cache them (see prompt.ts).
 *
 * Earlier turns are sent without the block. The history is rebuilt from the
 * browser on every request, and the browser never saw it, so the prefix up to
 * the previous question matches what the provider cached last time.
 *
 * The header is fixed text, so a person could type it. It carries no authority
 * (the role comes from which prompt and tools the server sends), but a typed
 * copy is still removed, so the model only ever sees one block and it is ours.
 */

export const CONTEXT_HEADER = "[Classroom context from the server]";
export const CONTEXT_FOOTER = "[End of context]";

const HEADER = String.raw`\[\s*classroom\s+context\s+from\s+the\s+server\s*\]`;
const FOOTER = String.raw`\[\s*end\s+of\s+context\s*\]`;
/** A whole typed block, header to footer: the fake lines inside go with it. */
const FAKE_BLOCK = new RegExp(`${HEADER}[\\s\\S]*?${FOOTER}`, "gi");
/** A header with no footer takes its own line with it, and nothing more. */
const FAKE_HEADER_LINE = new RegExp(`^.*${HEADER}.*$`, "gim");
const MARKERS = new RegExp(`${HEADER}|${FOOTER}`, "gi");

/**
 * Remove anything imitating our context block from text a person wrote: a
 * whole header-to-footer block including the claims inside it, a lone header
 * line, and any stray marker. A person's actual question is left alone.
 */
export function stripFakeContext(text: string): string {
  return text.replace(FAKE_BLOCK, "").replace(FAKE_HEADER_LINE, "").replace(MARKERS, "").replace(/\n{3,}/g, "\n\n").trim();
}

export type ServerContext = {
  classroom: string;
  timeZone: string;
  now: number;
  /** Recent decisions on the agent's proposals, one line each, newest first. */
  approvals?: string[];
};

export function serverContextBlock(ctx: ServerContext): string {
  // The classroom name is written by a teacher; it still goes through the same filter.
  const name = stripFakeContext(ctx.classroom).replace(/\s+/g, " ").slice(0, 120);
  const lines = [
    CONTEXT_HEADER,
    `Classroom: ${name}`,
    `Time zone: ${ctx.timeZone} (${zoneLabel(ctx.now, ctx.timeZone)})`,
    `Now: ${formatInZone(ctx.now, ctx.timeZone, "full")}`,
  ];
  const approvals = (ctx.approvals ?? []).slice(0, 10);
  if (approvals.length) {
    lines.push("Your recent proposals and what the teacher decided:");
    for (const a of approvals) lines.push(`- ${a.replace(/\s+/g, " ").slice(0, 200)}`);
  }
  lines.push(CONTEXT_FOOTER);
  return lines.join("\n");
}

export type Turn = { role: "user" | "assistant"; content: string };

/** A copy of the history with the block on top of the last user turn only. */
export function withServerContext<T extends Turn>(turns: T[], block: string): T[] {
  const out = turns.slice();
  const last = out.length - 1;
  if (last < 0 || out[last]!.role !== "user") return out;
  out[last] = { ...out[last]!, content: `${block}\n\n${out[last]!.content}` };
  return out;
}
