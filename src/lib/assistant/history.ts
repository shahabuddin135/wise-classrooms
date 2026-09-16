import type Anthropic from "@anthropic-ai/sdk";

/**
 * Turn the browser's chat history into Claude messages.
 *
 * The history comes from the client, so it is untrusted: only the TEXT of user
 * and assistant turns is kept. Tool calls, tool results, reasoning and system
 * parts are dropped, so a tampered history can't forge a tool result ("the
 * database says you're the teacher") or smuggle in instructions dressed as the
 * system. The assistant simply looks things up again if it needs them.
 */

export const HISTORY_LIMITS = { maxTurns: 20, maxCharsPerTurn: 8000, maxTotalChars: 60_000 };

type Incoming = { role: "user" | "assistant" | "system"; parts: unknown[] };

export function toModelHistory(
  incoming: Incoming[]
): { ok: true; messages: Anthropic.Beta.BetaMessageParam[] } | { ok: false; error: string } {
  const turns: { role: "user" | "assistant"; text: string }[] = [];
  for (const m of incoming) {
    if (m.role === "system") continue;
    const text = m.parts
      .filter((p): p is { type: "text"; text: string } => !!p && typeof p === "object" && (p as { type?: unknown }).type === "text" && typeof (p as { text?: unknown }).text === "string")
      .map((p) => p.text)
      .join("\n")
      .trim()
      .slice(0, HISTORY_LIMITS.maxCharsPerTurn);
    if (!text) continue;
    // Merge consecutive same-role turns rather than sending an odd sequence.
    const last = turns.at(-1);
    if (last && last.role === m.role) last.text = `${last.text}\n\n${text}`.slice(0, HISTORY_LIMITS.maxCharsPerTurn);
    else turns.push({ role: m.role, text });
  }

  let recent = turns.slice(-HISTORY_LIMITS.maxTurns);
  while (recent.length && recent[0]!.role !== "user") recent = recent.slice(1);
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

/**
 * The assistant turn to send back on the next loop iteration. Normally the
 * content unchanged (thinking blocks included, as the API requires). After a
 * mid-output server-side fallback, the thinking and tool-use blocks produced
 * BEFORE the last fallback marker belong to the model that declined and must
 * not be echoed; text and everything after the marker stay.
 */
export function echoableContent(content: Anthropic.Beta.BetaContentBlock[]): Anthropic.Beta.BetaContentBlock[] {
  let lastFallback = -1;
  content.forEach((b, i) => {
    if ((b as { type: string }).type === "fallback") lastFallback = i;
  });
  if (lastFallback < 0) return content;
  return content.filter((b, i) => {
    if (i >= lastFallback) return true;
    const type = (b as { type: string }).type;
    return !(type === "thinking" || type === "redacted_thinking" || type === "tool_use");
  });
}
