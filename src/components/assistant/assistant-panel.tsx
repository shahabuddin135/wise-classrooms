"use client";

import { useMemo, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { Assistant, Copy, RefreshCw, Trash2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { Conversation, ConversationContent, ConversationEmptyState, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageAction, MessageActions, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputFooter, PromptInputSubmit, PromptInputTextarea } from "@/components/ai-elements/prompt-input";
import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion";
import { Tool } from "@/components/ai-elements/tool";
import { Loader } from "@/components/ai-elements/loader";

const STUDENT_SUGGESTIONS = [
  "What's due this week?",
  "When is my next class?",
  "What did we cover in the last class?",
  "What will this course teach me?",
];
const TEACHER_SUGGESTIONS = [
  "Which upcoming classes have no assignment yet?",
  "Summarise the course outline",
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
};

function messageText(m: UIMessage): string {
  return m.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("\n\n");
}

/**
 * The course assistant, in a side panel. It lives in the classroom layout, so a
 * conversation survives moving between pages of the same classroom; it isn't
 * stored anywhere else and is gone when the tab closes.
 */
export function AssistantPanel({ portalId, portalName, isTeacher }: { portalId: string; portalName: string; isTeacher: boolean }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const transport = useMemo(() => new DefaultChatTransport({ api: "/api/assistant", body: { portalId } }), [portalId]);
  const { messages, sendMessage, status, stop, error, regenerate, setMessages, clearError } = useChat({
    id: `assistant-${portalId}`,
    transport,
    onError: () => {
      /* shown inline below */
    },
  });

  const busy = status === "submitted" || status === "streaming";
  const send = (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    clearError();
    void sendMessage({ text: t });
    setInput("");
  };

  const lastIsUser = messages.at(-1)?.role === "user";

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        className="tone-300 shrink-0 gap-1.5 bg-tone-soft font-semibold text-tone hover:bg-tone-soft hover:text-tone hover:ring-1 hover:ring-tone-line"
        data-tour="assistant"
      >
        <Assistant aria-hidden />
        <span className="hidden md:inline">Ask</span>
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="tone-300 flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="flex-row items-center justify-between gap-2 border-b border-t-[3px] border-t-tone-fill bg-tone-soft/50 px-4 py-3">
            <div className="min-w-0">
              <SheetTitle className="flex items-center gap-2 text-[15px]">
                <span className="flex size-7 items-center justify-center rounded-md bg-tone-fill text-tone-on-fill">
                  <Assistant className="size-4" aria-hidden />
                </span>
                Course assistant
              </SheetTitle>
              <SheetDescription className="truncate text-[12px]">Answers from {portalName}. It can make mistakes.</SheetDescription>
            </div>
            {messages.length > 0 ? (
              <Button
                size="icon-sm"
                variant="ghost"
                className="mr-6 text-muted-foreground"
                onClick={() => {
                  stop();
                  setMessages([]);
                }}
                aria-label="Start a new conversation"
              >
                <Trash2 aria-hidden />
              </Button>
            ) : null}
          </SheetHeader>

          <Conversation className="min-h-0">
            <ConversationContent>
              {messages.length === 0 ? (
                <ConversationEmptyState
                  icon={<Assistant />}
                  title={isTeacher ? "Ask about your classroom" : "Ask about your course"}
                  description={
                    isTeacher
                      ? "It looks things up in this classroom's classes, assignments, outline and announcements."
                      : "It finds answers in your classes, assignments and course outline, and helps you understand them. It won't do your assignments for you."
                  }
                />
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
                                detail={
                                  part.state === "output-available" && typeof (part.output as { count?: unknown })?.count === "number"
                                    ? `${(part.output as { count: number }).count} found`
                                    : undefined
                                }
                              />
                            ) : null
                          )
                        : null}
                      {text ? (
                        <MessageContent>{m.role === "assistant" ? <MessageResponse>{text}</MessageResponse> : <p className="whitespace-pre-wrap">{text}</p>}</MessageContent>
                      ) : null}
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

          <div className="space-y-2 border-t p-3">
            {messages.length === 0 ? (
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
                placeholder={isTeacher ? "Ask about your classroom…" : "Ask about your course…"}
                aria-label="Message the course assistant"
              />
              <PromptInputFooter>
                <span className="px-1 text-[11px] text-muted-foreground">Enter to send · Shift+Enter for a new line</span>
                <PromptInputSubmit status={status} onStop={stop} disabled={!input.trim()} />
              </PromptInputFooter>
            </PromptInput>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
