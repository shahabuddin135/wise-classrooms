import { createUIMessageStream, createUIMessageStreamResponse, stepCountIs, streamText, type ModelMessage } from "ai";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getUser, isGuest } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { AppError } from "@/lib/errors";
import { isValidTimeZone } from "@/lib/datetime";
import { systemFor } from "@/lib/assistant/prompt";
import { serverContextBlock, withServerContext } from "@/lib/assistant/context";
import { assistantProvider } from "@/lib/assistant/config";
import { assistantModel, providerOptions } from "@/lib/assistant/model";
import { assistantTools, toolLabel, type ToolContext } from "@/lib/assistant/tools";
import { toModelHistory } from "@/lib/assistant/history";
import { friendlyError } from "@/lib/assistant/errors";
import { recentDecisions } from "@/lib/assistant/proposals/registry";

/**
 * POST /api/assistant — the course assistant.
 *
 * The model is whichever provider is configured (Gemini, Groq or Claude); the
 * prompt, the tools and everything the browser sees are the same either way.
 * Only members of the classroom can ask, every tool runs as them through RLS,
 * and nothing is stored: the conversation lives in the browser tab.
 *
 * The stream is written by hand rather than handed straight to the client, so
 * the browser is told that a lookup ran and how many rows it found — never the
 * rows themselves. The client sends the history back on the next turn, so the
 * less of the model's working that lives there, the less there is to forge.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_STEPS = 6;

const bodySchema = z.object({
  portalId: z.string().uuid(),
  messages: z
    .array(
      z.object({
        id: z.string().max(200).optional(),
        role: z.enum(["user", "assistant", "system"]),
        parts: z.array(z.unknown()).max(100),
      })
    )
    .min(1)
    .max(80),
});

export async function POST(request: NextRequest) {
  const provider = assistantProvider();
  if (!provider) {
    return NextResponse.json({ error: "The course assistant isn't set up yet." }, { status: 503 });
  }

  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in to use the assistant." }, { status: 401 });
  // Every message costs model tokens, and a guest account costs nothing to
  // make, so the agent is for saved accounts (MEMORY D46).
  if (isGuest(user)) {
    return NextResponse.json({ error: "Save your account to use the course agent. It takes a minute, and everything you've made stays." }, { status: 403 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const { portalId } = parsed.data;

  const history = toModelHistory(parsed.data.messages);
  if (!history.ok) return NextResponse.json({ error: history.error }, { status: 400 });

  const supabase = await createClient();
  const [{ data: member }, { data: portal }] = await Promise.all([
    supabase.from("portal_members").select("role").eq("portal_id", portalId).eq("user_id", user.id).eq("status", "active").maybeSingle<{ role: "owner" | "admin" | "student" }>(),
    supabase.from("portals").select("slug, name, class_timezone").eq("id", portalId).maybeSingle<{ slug: string; name: string; class_timezone: string | null }>(),
  ]);
  if (!member || !portal) return NextResponse.json({ error: "Join this classroom to use its assistant." }, { status: 403 });

  try {
    // Short window for bursts, daily cap for cost. Owners can raise these.
    await enforceRateLimit(`assistant:10m:${user.id}`, 20, 600);
    await enforceRateLimit(`assistant:day:${user.id}`, 150, 86_400);
  } catch (err) {
    if (err instanceof AppError && err.code === "RATE_LIMITED") {
      return NextResponse.json({ error: "You've asked a lot in a short time. Try again a little later." }, { status: 429 });
    }
    throw err;
  }

  const timeZone = isValidTimeZone(portal.class_timezone) ? portal.class_timezone : "UTC";
  const ctx: ToolContext = { portalId, slug: portal.slug, role: member.role, timeZone, userId: user.id };
  // Same bytes for everyone in this role, so the provider caches it with the
  // tools. What changes per request rides on the latest message instead,
  // including what a teacher has decided on earlier cards (from the audit
  // trail, never from the chat history the browser sent).
  const system = systemFor(member.role);
  const approvals = member.role === "student" ? [] : await recentDecisions(portalId, user.id);
  const messages = withServerContext(history.messages, serverContextBlock({ classroom: portal.name, timeZone, now: Date.now(), approvals }));

  const stream = createUIMessageStream({
    onError: friendlyError,
    execute: async ({ writer }) => {
      const found = new Map<string, { count: number | null; name: string | null }>();
      const result = streamText({
        model: assistantModel(provider),
        system,
        messages: messages as ModelMessage[],
        tools: assistantTools(
          ctx,
          (id, outcome) => found.set(id, outcome),
          // A proposal becomes a card in the chat. The signed token rides only
          // on this part, to the browser; the model is never given it.
          (card) => writer.write({ type: "data-proposal", id: card.proposal_id, data: card })
        ),
        stopWhen: stepCountIs(MAX_STEPS),
        // On the last step there is nowhere left to go, so take the tools away
        // and make the model write. Without this, a model that spends its whole
        // budget looking things up ends the turn with tool results and no
        // answer, and the person is told it couldn't finish while the thing it
        // needed is sitting in the results.
        prepareStep: ({ stepNumber }) => (stepNumber >= MAX_STEPS - 1 ? { toolChoice: "none" } : {}),
        providerOptions: providerOptions(provider),
        abortSignal: request.signal,
        // One line per answer: what it cost, and how much of the prompt the
        // provider served from its cache. The prefix is built to be cached
        // (prompt.ts); this is where to see whether it is.
        onFinish: ({ totalUsage, steps }) => {
          const cached = totalUsage.inputTokenDetails?.cacheReadTokens ?? 0;
          console.info(
            `[assistant] ${member.role} steps=${steps.length} in=${totalUsage.inputTokens ?? "?"} cached=${cached} out=${totalUsage.outputTokens ?? "?"}`
          );
        },
      });

      let answered = false;
      for await (const part of result.fullStream) {
        switch (part.type) {
          case "start-step":
            writer.write({ type: "start-step" });
            break;
          case "finish-step":
            writer.write({ type: "finish-step" });
            break;
          case "text-start":
            writer.write({ type: "text-start", id: part.id });
            break;
          case "text-delta":
            if (part.text) answered = true;
            writer.write({ type: "text-delta", id: part.id, delta: part.text });
            break;
          case "text-end":
            writer.write({ type: "text-end", id: part.id });
            break;
          case "tool-input-start":
            writer.write({ type: "tool-input-start", toolCallId: part.id, toolName: part.toolName, dynamic: true });
            break;
          case "tool-call":
            writer.write({
              type: "tool-input-available",
              toolCallId: part.toolCallId,
              toolName: part.toolName,
              input: part.input,
              dynamic: true,
              title: toolLabel(part.toolName, part.input),
            });
            break;
          case "tool-result": {
            // The rows themselves never reach the browser. How many there were,
            // and the name of the one thing opened, are enough to show work.
            const outcome = found.get(part.toolCallId) ?? { count: null, name: null };
            writer.write({ type: "tool-output-available", toolCallId: part.toolCallId, output: outcome, dynamic: true });
            break;
          }
          case "tool-error":
            writer.write({
              type: "tool-output-error",
              toolCallId: part.toolCallId,
              errorText: "That lookup didn't work.",
              dynamic: true,
            });
            break;
          case "error":
            throw part.error;
          default:
            break;
        }
      }

      // A model can stop on a refusal, a content filter, or the step limit with
      // nothing said. Silence reads as a broken app, so say something true.
      const reason = await result.finishReason;
      if (!answered) {
        const id = "closing";
        writer.write({ type: "text-start", id });
        writer.write({
          type: "text-delta",
          id,
          delta:
            reason === "content-filter"
              ? "I can't help with that one. Try asking about the course, a class or an assignment."
              : "I looked through a lot but couldn't finish. Try a narrower question.",
        });
        writer.write({ type: "text-end", id });
      }
    },
  });

  return createUIMessageStreamResponse({ stream, headers: { "Cache-Control": "private, no-store" } });
}
