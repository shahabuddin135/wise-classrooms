import { stripFakeContext } from "./context";

/**
 * Turn the browser's chat history into model messages.
 *
 * The history comes from the client, so it is untrusted: only the TEXT of user
 * and assistant turns is kept. Tool calls, tool results, reasoning and system
 * parts are dropped, so a tampered history can't forge a tool result ("the
 * database says you're the teacher") or smuggle in instructions dressed as the
 * system. The assistant simply looks things up again if it needs them. Text a
 * person typed that imitates the server's context block is removed as well.
 *
 * It is also budgeted, because every step of every answer re-sends it. The last
 * few turns are what the next answer depends on, so they are kept whole; older
 * answers are the least useful and the most expensive part of a long chat, so
 * they are shortened first, and the oldest turns go after that.
 */

export const HISTORY_LIMITS = {
  maxTurns: 16,
  maxCharsPerTurn: 8000,
  maxTotalChars: 24_000,
  /** The newest messages kept whole: the previous question, its answer, and this question. */
  keepWhole: 3,
  /** Older assistant answers are clipped to this. */
  oldAnswerChars: 1200,
};

type Incoming = { role: "user" | "assistant" | "system"; parts: unknown[] };

export type ModelTurn = { role: "user" | "assistant"; content: string };

const SHORTENED = " …(earlier answer shortened)";

export function toModelHistory(
  incoming: Incoming[]
): { ok: true; messages: ModelTurn[] } | { ok: false; error: string } {
  const turns: { role: "user" | "assistant"; text: string }[] = [];
  for (const m of incoming) {
    if (m.role === "system") continue;
    const joined = m.parts
      .filter((p): p is { type: "text"; text: string } => !!p && typeof p === "object" && (p as { type?: unknown }).type === "text" && typeof (p as { text?: unknown }).text === "string")
      .map((p) => p.text)
      .join("\n");
    const text = (m.role === "user" ? stripFakeContext(joined) : joined.trim()).slice(0, HISTORY_LIMITS.maxCharsPerTurn);
    if (!text) continue;
    // Merge consecutive same-role turns rather than sending an odd sequence.
    const last = turns.at(-1);
    if (last && last.role === m.role) last.text = `${last.text}\n\n${text}`.slice(0, HISTORY_LIMITS.maxCharsPerTurn);
    else turns.push({ role: m.role, text });
  }

  let recent = turns.slice(-HISTORY_LIMITS.maxTurns);
  while (recent.length && recent[0]!.role !== "user") recent = recent.slice(1);

  // Shorten older answers before dropping anything whole.
  const wholeFrom = recent.length - HISTORY_LIMITS.keepWhole;
  recent = recent.map((t, i) =>
    i < wholeFrom && t.role === "assistant" && t.text.length > HISTORY_LIMITS.oldAnswerChars
      ? { ...t, text: t.text.slice(0, HISTORY_LIMITS.oldAnswerChars) + SHORTENED }
      : t
  );

  let total = recent.reduce((n, t) => n + t.text.length, 0);
  while (recent.length > 1 && total > HISTORY_LIMITS.maxTotalChars) {
    total -= recent[0]!.text.length;
    recent = recent.slice(1);
    while (recent.length && recent[0]!.role !== "user") {
      total -= recent[0]!.text.length;
      recent = recent.slice(1);
    }
  }

  if (recent.length === 0 || recent.at(-1)!.role !== "user") return { ok: false, error: "Ask a question first." };
  return { ok: true, messages: recent.map((t) => ({ role: t.role, content: t.text })) };
}
