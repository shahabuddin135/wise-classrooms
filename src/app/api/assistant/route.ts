import Anthropic from "@anthropic-ai/sdk";
import { createUIMessageStream, createUIMessageStreamResponse } from "ai";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { AppError } from "@/lib/errors";
import { formatInZone, isValidTimeZone } from "@/lib/datetime";
import { ASSISTANT_SYSTEM, requestContext } from "@/lib/assistant/prompt";
import { ASSISTANT_TOOLS, runTool, toolLabel, type ToolContext } from "@/lib/assistant/tools";
import { toModelHistory, echoableContent } from "@/lib/assistant/history";

/**
 * POST /api/assistant — the course assistant.
 *
 * Claude is called through the official Anthropic SDK (streaming manual tool
 * loop); the response is streamed in the AI SDK's UI message protocol so the
 * browser uses `useChat` and AI Elements. Only members of the classroom can
 * ask, every tool runs as them through RLS, and nothing is stored: the
 * conversation lives in the browser tab.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MODEL = process.env.ASSISTANT_MODEL || "claude-opus-5";
const MAX_STEPS = 6;
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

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

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic());

function friendlyError(err: unknown): string {
  if (err instanceof Anthropic.RateLimitError) return "The assistant is busy right now. Try again in a minute.";
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
    return "The assistant isn't configured correctly. Let your teacher know.";
  }
  if (err instanceof Anthropic.APIConnectionError) return "Couldn't reach the assistant. Check your connection and try again.";
  return "Something went wrong while answering. Try again.";
}

export async function POST(request: NextRequest) {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    return NextResponse.json({ error: "The course assistant isn't set up yet." }, { status: 503 });
  }

  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in to use the assistant." }, { status: 401 });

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
  const ctx: ToolContext = { portalId, slug: portal.slug, role: member.role, timeZone };
  const system: Anthropic.Beta.BetaTextBlockParam[] = [
    { type: "text", text: ASSISTANT_SYSTEM, cache_control: { type: "ephemeral" } },
    { type: "text", text: requestContext({ classroom: portal.name, role: member.role, timeZone, today: formatInZone(Date.now(), timeZone, "full") }) },
  ];

  const stream = createUIMessageStream({
    onError: friendlyError,
    execute: async ({ writer }) => {
      writer.write({ type: "start" });
      let messages: Anthropic.Beta.BetaMessageParam[] = history.messages;
      let finished = false;

      for (let step = 0; step < MAX_STEPS && !finished; step++) {
        writer.write({ type: "start-step" });
        const response = anthropic().beta.messages.stream(
          {
            model: MODEL,
            max_tokens: 64000,
            betas: [FALLBACK_BETA],
            fallbacks: "default",
            thinking: { type: "adaptive" },
            system,
            tools: ASSISTANT_TOOLS,
            messages,
          },
          { signal: request.signal }
        );

        // Stream text as it arrives; announce tool calls as soon as they start.
        const openText = new Map<number, string>();
        for await (const event of response) {
          if (event.type === "content_block_start") {
            if (event.content_block.type === "text") {
              const id = `s${step}-b${event.index}`;
              openText.set(event.index, id);
              writer.write({ type: "text-start", id });
            } else if (event.content_block.type === "tool_use") {
              writer.write({ type: "tool-input-start", toolCallId: event.content_block.id, toolName: event.content_block.name, dynamic: true });
            }
          } else if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            const id = openText.get(event.index);
            if (id) writer.write({ type: "text-delta", id, delta: event.delta.text });
          } else if (event.type === "content_block_stop") {
            const id = openText.get(event.index);
            if (id) {
              writer.write({ type: "text-end", id });
              openText.delete(event.index);
            }
          }
        }
        const message = await response.finalMessage();
        writer.write({ type: "finish-step" });

        if (message.stop_reason === "refusal") {
          const id = `s${step}-refusal`;
          writer.write({ type: "text-start", id });
          writer.write({ type: "text-delta", id, delta: "I can't help with that one. Try asking about the course, a class or an assignment." });
          writer.write({ type: "text-end", id });
          break;
        }

        const content = echoableContent(message.content);
        if (message.stop_reason === "pause_turn") {
          messages = [...messages, { role: "assistant", content }];
          continue;
        }
        if (message.stop_reason !== "tool_use") {
          finished = true;
          break;
        }

        const toolUses = content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
        messages = [...messages, { role: "assistant", content }];
        // Run the lookups together and return every result in ONE user message.
        const results = await Promise.all(
          toolUses.map(async (call): Promise<Anthropic.Beta.BetaToolResultBlockParam> => {
            writer.write({ type: "tool-input-available", toolCallId: call.id, toolName: call.name, input: call.input, dynamic: true, title: toolLabel(call.name, call.input) });
            const result = await runTool(call.name, call.input, ctx);
            if (result.isError) {
              writer.write({ type: "tool-output-error", toolCallId: call.id, errorText: result.content, dynamic: true });
            } else {
              writer.write({ type: "tool-output-available", toolCallId: call.id, output: { count: result.count }, dynamic: true });
            }
            return { type: "tool_result", tool_use_id: call.id, content: result.content, is_error: result.isError };
          })
        );
        messages = [...messages, { role: "user", content: results }];
      }

      if (!finished && messages.at(-1)?.role === "user") {
        const id = "limit";
        writer.write({ type: "text-start", id });
        writer.write({ type: "text-delta", id, delta: "\n\nI looked through a lot but couldn't finish. Try a narrower question." });
        writer.write({ type: "text-end", id });
      }
      writer.write({ type: "finish" });
    },
  });

  return createUIMessageStreamResponse({ stream, headers: { "Cache-Control": "private, no-store" } });
}
