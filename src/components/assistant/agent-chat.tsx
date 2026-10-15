"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { Assistant, Copy, RefreshCw, Trash2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageAction, MessageActions, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputFooter, PromptInputSubmit, PromptInputTextarea } from "@/components/ai-elements/prompt-input";
import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion";
import { Tool } from "@/components/ai-elements/tool";
import { Loader } from "@/components/ai-elements/loader";
import { ProposalCard, type ProposalCardData } from "@/components/assistant/proposal-card";

const STUDENT_SUGGESTIONS = [
  "What should I work on next?",
  "Explain my current lesson in simple words",
  "What did my teacher say about my work?",
  "Why did I miss questions on my last quiz?",
];
const TEACHER_SUGGESTIONS = [
  "Which upcoming classes have no assignment yet?",
  "Create a draft assignment for the next class",
  "Draft an announcement reminding students about this week's deadline",
  "What's coming up in the next two weeks?",
];

const TOOL_LABELS: Record<string, string> = {
  search_course: "Searching the course",
  get_course_outline: "Reading the course outline",
  list_classes: "Checking the schedule",
  get_class: "Opening a class",
  list_assignments: "Checking assignments",
  get_assignment: "Opening an assignment",
  list_announcements: "Reading announcements",
  get_my_progress: "Checking your progress",
  propose_assignment: "Drafting an assignment change",
  propose_due_dates: "Drafting due-date changes",
  propose_class: "Drafting a class change",
  propose_classes_bulk: "Drafting changes to several classes",
  get_assignment_stats: "Counting submissions",
  list_class_series: "Checking the weekly schedules",
  propose_series: "Drafting a series change",
  propose_announcement: "Drafting an announcement",
  propose_move_to_class: "Drafting a move into a class",
  propose_resource: "Drafting a resource change",
  propose_media: "Drafting a media change",
  propose_course_module: "Drafting a course outline change",
  propose_lesson: "Drafting a lesson change",
  list_lessons: "Checking the lessons",
  get_lesson: "Opening a lesson",
  get_my_feedback: "Reading your feedback",
  review_my_quiz: "Reviewing your quiz",
  list_materials: "Checking class materials",
};

/** Roughly 200 KB of history is plenty; past that we keep the recent end of it. */
const STORE_LIMIT = 200_000;

/**
 * The line under a lookup: what it found, in the few words the server sends.
 * A list says how many rows; opening one thing says which thing.
 */
function toolDetail(output: unknown): string | undefined {
  if (!output || typeof output !== "object") return undefined;
  const { count, name } = output as { count?: unknown; name?: unknown };
  if (typeof name === "string" && name) return name;
  if (typeof count === "number") return `${count} found`;
  return undefined;
}

function withoutTokens(m: UIMessage): UIMessage {
  if (!m.parts.some((p) => p.type === "data-proposal")) return m;
  return {
    ...m,
    parts: m.parts.map((p) =>
      p.type === "data-proposal" ? ({ ...p, data: { ...(p as { data: ProposalCardData }).data, token: undefined } } as typeof p) : p
    ),
  };
}

function messageText(m: UIMessage): string {
  return m.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("\n\n");
}

/**
 * Keep the conversation for the life of the tab.
 *
 * The assistant used to live in the classroom layout, which stayed mounted
 * while you moved between pages, so a conversation survived. On its own page it
 * unmounts the moment you leave, so the same promise is kept here instead:
 * sessionStorage, one key per classroom, gone when the tab closes. Nothing goes
 * to the server, which is still true of the whole assistant.
 */
function useStoredMessages(key: string, messages: UIMessage[], restore: (m: UIMessage[]) => void) {
  const restored = useRef(false);

  // Read in an effect rather than in render: the server renders an empty
  // conversation, and hydration has to match it.
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    try {
      const saved = sessionStorage.getItem(key);
      if (!saved) return;
      const parsed: unknown = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) restore(parsed as UIMessage[]);
    } catch {
      // Private mode, a full quota, or something we did not write. Start fresh.
    }
  }, [key, restore]);

  useEffect(() => {
    // An empty list is never written back. On the render right after mount the
    // restore is still in flight, and treating that as "they cleared it" would
    // throw away the conversation we were in the middle of reading.
    if (!restored.current || messages.length === 0) return;
    try {
      // A card's token never goes into storage: a restored chat shows its old
      // cards to read, not to approve.
      let keep = messages.map(withoutTokens);
      let json = JSON.stringify(keep);
      while (json.length > STORE_LIMIT && keep.length > 2) {
        keep = keep.slice(2);
        json = JSON.stringify(keep);
      }
      sessionStorage.setItem(key, json);
    } catch {
      // Out of quota. What is on screen is unaffected.
    }
  }, [key, messages]);

  /** Forget it, for the one case where that is what was asked: New chat. */
  return useCallback(() => {
    try {
      sessionStorage.removeItem(key);
    } catch {
      // Nothing was stored, which is the state we wanted anyway.
    }
  }, [key]);
}

/**
 * The course agent, as a page of its own.
 *
 * It fills the space under the top bar and scrolls inside itself, so the
 * composer is always the last thing on screen and a long answer never pushes it
 * off the bottom of a phone. Answers are Markdown, and everything one can
 * contain (a table, a fenced code block, a long link) is held inside the width
 * of the message rather than stretching the page sideways.
 */
export function AgentChat({ portalId, portalName, isTeacher }: { portalId: string; portalName: string; isTeacher: boolean }) {
  const [input, setInput] = useState("");
  const transport = useMemo(() => new DefaultChatTransport({ api: "/api/assistant", body: { portalId } }), [portalId]);
  const { messages, sendMessage, status, stop, error, regenerate, setMessages, clearError } = useChat({
    id: `assistant-${portalId}`,
    transport,
    onError: () => {
      /* shown inline below */
    },
  });

  const forgetStored = useStoredMessages(`wp-agent-${portalId}`, messages, setMessages);

  const busy = status === "submitted" || status === "streaming";
  const send = (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    clearError();
    void sendMessage({ text: t });
    setInput("");
  };

  const lastIsUser = messages.at(-1)?.role === "user";
  const empty = messages.length === 0;

  return (
    <section
      aria-label="Course agent"
      className={[
        "tone-brand flex flex-col overflow-hidden rounded-lg border bg-card",
        // The top bar is 3rem and the page pads 2.5rem (3.5rem from sm up).
        // Filling exactly what is left keeps the composer on screen and the
        // transcript scrolling inside it, on a phone as much as on a laptop.
        "h-[calc(100svh-5.5rem)] min-h-[28rem] sm:h-[calc(100svh-6.5rem)]",
      ].join(" ")}
    >
      <header className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-tone-fill text-tone-on-fill">
            <Assistant className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-bold">Course agent</h1>
            <p className="truncate text-[12px] text-muted-foreground">Answers from {portalName}. It can make mistakes.</p>
          </div>
        </div>
        {!empty ? (
          <Button
            size="sm"
            variant="outline"
            className="shrink-0"
            onClick={() => {
              stop();
              setMessages([]);
              clearError();
              forgetStored();
            }}
          >
            <Trash2 aria-hidden />
            <span className="hidden sm:inline">New chat</span>
            <span className="sr-only sm:hidden">Start a new conversation</span>
          </Button>
        ) : null}
      </header>

      <Conversation className="min-h-0">
        {/* Full height only while empty, so the greeting can sit in the
            middle of the space instead of clinging to the top of it. */}
        <ConversationContent className={`mx-auto w-full min-w-0 max-w-3xl px-3 sm:px-5 ${empty ? "min-h-full" : ""}`}>
          {empty ? (
            <Greeting isTeacher={isTeacher} />
          ) : (
            messages.map((m, index) => {
              const text = messageText(m);
              const last = index === messages.length - 1;
              return (
                <Message key={m.id} from={m.role}>
                  {m.role === "assistant"
                    ? m.parts.map((part, i) =>
                        part.type === "dynamic-tool" ? (
                          <Tool
                            key={`${m.id}-t${i}`}
                            state={part.state}
                            label={part.title ?? TOOL_LABELS[part.toolName] ?? "Looking something up"}
                            detail={part.state === "output-available" ? toolDetail(part.output) : undefined}
                          />
                        ) : null
                      )
                    : null}
                  {text ? (
                    <MessageContent>
                      {m.role === "assistant" ? <MessageResponse>{text}</MessageResponse> : <p className="whitespace-pre-wrap">{text}</p>}
                    </MessageContent>
                  ) : null}
                  {m.role === "assistant"
                    ? m.parts.map((part, i) =>
                        part.type === "data-proposal" ? (
                          <ProposalCard key={`${m.id}-p${i}`} card={(part as { data: ProposalCardData }).data} />
                        ) : null
                      )
                    : null}
                  {m.role === "assistant" && text && !(last && busy) ? (
                    <MessageActions>
                      <MessageAction
                        tooltip="Copy"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(text);
                            toast("Copied", "success");
                          } catch {
                            toast("Couldn't copy", "error");
                          }
                        }}
                      >
                        <Copy aria-hidden />
                      </MessageAction>
                      {last ? (
                        <MessageAction tooltip="Try again" onClick={() => void regenerate()}>
                          <RefreshCw aria-hidden />
                        </MessageAction>
                      ) : null}
                    </MessageActions>
                  ) : null}
                </Message>
              );
            })
          )}
          {status === "submitted" || (busy && lastIsUser) ? (
            <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
              <Loader size={14} /> Thinking…
            </div>
          ) : null}
          {error ? (
            <div role="alert" className="rounded-md border border-danger/30 bg-danger/5 px-3 py-2 text-[13px] text-danger">
              {error.message || "Something went wrong."}{" "}
              <button type="button" className="font-medium underline" onClick={() => void regenerate()}>
                Try again
              </button>
            </div>
          ) : null}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="shrink-0 border-t bg-card/80 px-3 py-3 sm:px-5">
        <div className="mx-auto w-full max-w-3xl space-y-2">
          {empty ? (
            <Suggestions>
              {(isTeacher ? TEACHER_SUGGESTIONS : STUDENT_SUGGESTIONS).map((s) => (
                <Suggestion key={s} suggestion={s} onClick={send} />
              ))}
            </Suggestions>
          ) : null}
          <PromptInput onSubmit={({ text }) => send(text)}>
            <PromptInputTextarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={4000}
              placeholder="Ask a question…"
              aria-label="Message the course agent"
            />
            <PromptInputFooter>
              {/* Enter and Shift+Enter mean nothing on a phone keyboard. */}
              <span className="hidden px-1 text-[11px] text-muted-foreground sm:inline">
                Press Enter to send · Shift + Enter for a new line
              </span>
              <span className="sm:hidden" />
              <PromptInputSubmit status={status} onStop={stop} disabled={!input.trim()} />
            </PromptInputFooter>
          </PromptInput>
        </div>
      </div>
    </section>
  );
}

/** The first thing you see: who is answering, and what is worth asking it. */
function Greeting({ isTeacher }: { isTeacher: boolean }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-6 sm:gap-6 md:flex-row-reverse md:justify-between md:gap-8 md:py-10">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/agent-mascot.png"
        alt=""
        width={660}
        height={371}
        className="w-36 max-w-full shrink-0 drop-shadow-[0_12px_24px_rgba(88,28,235,0.25)] sm:w-48 md:w-56 lg:w-64"
      />
      <div className="min-w-0 text-center md:text-left">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
          Hi there, <span aria-hidden>👋</span>
        </h2>
        <p className="mt-1 text-2xl font-bold tracking-tight text-tone sm:text-3xl lg:text-4xl">How can I help you today?</p>
        <p className="mx-auto mt-3 max-w-md text-[14px] leading-relaxed text-muted-foreground sm:text-[15px] md:mx-0">
          {isTeacher
            ? "Ask anything about this classroom: assignments, classes, announcements, or your course content. It only ever looks at what is already here."
            : "Ask anything about this classroom: assignments, classes, announcements, or your course content. It won't do your assignments for you."}
        </p>
      </div>
    </div>
  );
}
