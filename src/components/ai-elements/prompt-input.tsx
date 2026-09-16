"use client";

/**
 * PromptInput — adapted from Vercel AI Elements (registry.ai-sdk.dev,
 * Apache-2.0). Trimmed to what a text-only course assistant needs: a form, an
 * auto-growing textarea (Enter sends, Shift+Enter adds a line, IME-safe), a
 * footer, and a submit button that becomes Stop while a reply streams. The
 * attachment, model-picker and speech parts of the original are left out.
 */

import type { ChatStatus } from "ai";
import type { ComponentProps, FormEvent, HTMLAttributes, KeyboardEventHandler } from "react";
import { useState } from "react";
import { ArrowUp, Loader2, Stop } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type PromptInputMessage = { text: string };

export type PromptInputProps = Omit<HTMLAttributes<HTMLFormElement>, "onSubmit"> & {
  onSubmit: (message: PromptInputMessage, event: FormEvent<HTMLFormElement>) => void;
};

export const PromptInput = ({ className, onSubmit, children, ...props }: PromptInputProps) => (
  <form
    className={cn(
      "w-full overflow-hidden rounded-lg border bg-card shadow-xs transition-colors focus-within:border-primary/60 focus-within:ring-[3px] focus-within:ring-ring/20",
      className
    )}
    onSubmit={(event) => {
      event.preventDefault();
      const text = String(new FormData(event.currentTarget).get("message") ?? "");
      onSubmit({ text }, event);
    }}
    {...props}
  >
    {children}
  </form>
);

export type PromptInputTextareaProps = ComponentProps<"textarea">;

export const PromptInputTextarea = ({ className, placeholder = "Ask about this course…", ...props }: PromptInputTextareaProps) => {
  const [isComposing, setIsComposing] = useState(false);

  const handleKeyDown: KeyboardEventHandler<HTMLTextAreaElement> = (e) => {
    if (e.key !== "Enter" || e.shiftKey || isComposing || e.nativeEvent.isComposing) return;
    e.preventDefault();
    const form = e.currentTarget.form;
    const submit = form?.querySelector('button[type="submit"]') as HTMLButtonElement | null;
    if (submit?.disabled) return;
    form?.requestSubmit();
  };

  return (
    <textarea
      className={cn(
        "field-sizing-content block max-h-40 min-h-12 w-full resize-none bg-transparent px-3 pt-2.5 pb-1 text-[14px] outline-none placeholder:text-muted-foreground",
        className
      )}
      name="message"
      onCompositionEnd={() => setIsComposing(false)}
      onCompositionStart={() => setIsComposing(true)}
      onKeyDown={handleKeyDown}
      placeholder={placeholder}
      {...props}
    />
  );
};

export type PromptInputFooterProps = HTMLAttributes<HTMLDivElement>;

export const PromptInputFooter = ({ className, ...props }: PromptInputFooterProps) => (
  <div className={cn("flex items-center justify-between gap-2 px-2 pb-2", className)} {...props} />
);

export type PromptInputSubmitProps = ComponentProps<typeof Button> & {
  status?: ChatStatus;
  onStop?: () => void;
};

export const PromptInputSubmit = ({ className, status, onStop, disabled, ...props }: PromptInputSubmitProps) => {
  const busy = status === "submitted" || status === "streaming";
  if (busy && onStop) {
    return (
      <Button type="button" size="icon-sm" variant="outline" onClick={onStop} aria-label="Stop" className={cn("size-8 rounded-md", className)}>
        {status === "submitted" ? <Loader2 className="animate-spin" aria-hidden /> : <Stop aria-hidden />}
      </Button>
    );
  }
  return (
    <Button type="submit" size="icon-sm" aria-label="Send" disabled={disabled} className={cn("size-8 rounded-md", className)} {...props}>
      <ArrowUp aria-hidden />
    </Button>
  );
};
