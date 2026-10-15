```slc
@block TASK BE-P14-01
priority: high
intent: "A course assistant that answers from THIS classroom's live content, sees exactly what the person asking sees, and helps students learn rather than doing their work"
scope: phase-14
depends_on: BE-P13-01

content:
  surfaces:
    model_call: "Official Anthropic SDK (@anthropic-ai/sdk), streaming manual tool loop, model claude-opus-5 (ASSISTANT_MODEL overrides), adaptive thinking, fallbacks: \"default\" (beta server-side-fallback-2026-07-01) so a policy decline is answered by the recommended fallback instead of failing"
    ui_protocol: "The reply is streamed in the AI SDK v7 UI message protocol (createUIMessageStream), so the browser uses useChat and AI Elements components — the Vercel surface the owner asked for, with Claude called through Anthropic's own SDK"
    route: "POST /api/assistant (route handler: parallel, abortable, never a server action)"

  knowledge_pipeline:
    decision: "Tool-based retrieval over live, RLS-scoped data instead of an embedding index"
    why: >
      The roadmap sketched pgvector chunks kept in step by an outbox. Reading
      the live tables and the trigger-maintained search index (0024) is current
      by construction — a class or assignment added a minute ago is already
      findable, with no job to run, no drift, and no second copy of classroom
      content to secure. It also needs no embeddings provider or second key.
    tools: "search_course, get_course_outline, list_classes, get_class, list_assignments, get_assignment, list_announcements, get_my_progress — all read-only, strict schemas, pinned to one portal, ids UUID-checked"

  security:
    identity: "Members only; tools run as the asker through RLS, so a student can't reach drafts, other classrooms or anyone else's submissions"
    untrusted_history: "The browser's history is reduced to the TEXT of user/assistant turns (src/lib/assistant/history.ts, tested): client-sent system messages, tool calls and tool outputs are dropped, so a tampered history can't forge a tool result or inject operator instructions"
    rendering: "Answers render through SafeMarkdown: no raw HTML, no remote images, links only http(s)/mailto or /p/ classroom paths (checked with safeInternalPath, never prefetched) — a model-written javascript: or //host link becomes plain text"
    limits: "20 questions / 10 min and 150 / day per person; 6 tool rounds per answer; 20 turns and 60k characters of history; nothing stored server-side"
    prompt: "Tool results are named as data, not instructions; the assistant states it cannot change anything in the classroom"

  guardrails: "Explains, hints and points at the class or resource; never writes the work a student must hand in and never predicts or assigns marks, grades or XP. Teachers get planning and drafting help instead."

  ui:
    components: "src/components/ai-elements/* — Conversation, Message, PromptInput, Suggestion, Tool, Loader adapted from Vercel AI Elements (Apache-2.0) onto the app's tokens, Hugeicons and SafeMarkdown; Streamdown and lucide are not used"
    panel: "Side panel in the classroom top bar (members only, only when a key is configured); role-aware suggestions, live tool status ('Searched the course for “…” · 4 found'), copy and retry, stop, clear; conversation lives in the tab only"

  verification:
    unit: "History conversion and fallback echo rules (6 tests)"
    end_to_end: >
      Browser against a production build with a scripted stand-in for
      POST /v1/messages (no model spend): request shape verified on the wire
      (claude-opus-5, adaptive thinking, fallbacks default + beta header, stable
      system prompt cached with per-request context after the breakpoint, 8
      strict tools), tool round trip through RLS returned only what the student
      may see, assistant turn echoed back unchanged, follow-up history text-only,
      refusal shown politely, forged system/tool parts stripped, signed-out 401,
      hostile links neutralised, no page errors.
    not_verified: "No live model call was made — this machine has no Anthropic credentials. The owner's first real question is the remaining check."
@end
```
