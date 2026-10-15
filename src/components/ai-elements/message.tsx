"use client";

/**
 * Message — adapted from Vercel AI Elements (registry.ai-sdk.dev, Apache-2.0).
 *
 * Changes: model output renders through SafeMarkdown (raw HTML dropped,
 * http(s)/mailto links only, no remote images) instead of Streamdown, so the
 * assistant's text follows the same rules as every other piece of user- or
 * model-authored Markdown in the app. Branching and attachments are omitted;
 * the assistant is text-only.
 */

import type { ComponentProps, HTMLAttributes } from "react";
import { memo } from "react";
import type { UIMessage } from "ai";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { cn } from "@/lib/utils";

export type MessageProps = HTMLAttributes<HTMLDivElement> & {
  from: UIMessage["role"];
};

export const Message = ({ className, from, ...props }: MessageProps) => (
  <div
    className={cn(
      "group flex w-full flex-col gap-1.5",
      from === "user" ? "is-user ml-auto max-w-[85%] items-end" : "is-assistant max-w-full",
      className
    )}
    {...props}
  />
);

export type MessageContentProps = HTMLAttributes<HTMLDivElement>;

export const MessageContent = ({ children, className, ...props }: MessageContentProps) => (
  <div
    className={cn(
      "flex w-fit max-w-full min-w-0 flex-col gap-2 overflow-hidden text-[14px]",
      "group-[.is-user]:rounded-lg group-[.is-user]:bg-primary group-[.is-user]:px-3.5 group-[.is-user]:py-2.5 group-[.is-user]:text-primary-foreground",
      "group-[.is-assistant]:text-foreground",
      className
    )}
    {...props}
  >
    {children}
  </div>
);

export type MessageActionsProps = ComponentProps<"div">;

export const MessageActions = ({ className, children, ...props }: MessageActionsProps) => (
  <div className={cn("flex items-center gap-0.5 opacity-70 transition-opacity group-hover:opacity-100", className)} {...props}>
    {children}
  </div>
);

export type MessageActionProps = ComponentProps<typeof Button> & { tooltip?: string; label?: string };

export const MessageAction = ({ tooltip, children, label, variant = "ghost", size = "icon-sm", ...props }: MessageActionProps) => {
  const button = (
    <Button size={size} type="button" variant={variant} className="size-7 text-muted-foreground" {...props}>
      {children}
      <span className="sr-only">{label || tooltip}</span>
    </Button>
  );
  if (!tooltip) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
};

export type MessageResponseProps = { children: string; className?: string };

/** Model output as safe Markdown. Memoised on the text, which is what changes while streaming. */
export const MessageResponse = memo(
  ({ className, children }: MessageResponseProps) => (
    <SafeMarkdown source={children} className={cn("size-full [&>*:first-child]:mt-0 [&>*:last-child]:mb-0", className)} />
  ),
  (prev, next) => prev.children === next.children && prev.className === next.className
);
MessageResponse.displayName = "MessageResponse";
