"use client";

/**
 * Conversation — adapted from Vercel AI Elements (registry.ai-sdk.dev,
 * Apache-2.0). Changes: Wise Classroom icon adapter, app spacing and tokens.
 */

import type { ComponentProps } from "react";
import { useCallback } from "react";
import { StickToBottom, useStickToBottomContext } from "use-stick-to-bottom";
import { ArrowDown } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ConversationProps = ComponentProps<typeof StickToBottom>;

export const Conversation = ({ className, ...props }: ConversationProps) => (
  <StickToBottom className={cn("relative flex-1 overflow-y-hidden", className)} initial="smooth" resize="smooth" role="log" {...props} />
);

export type ConversationContentProps = ComponentProps<typeof StickToBottom.Content>;

export const ConversationContent = ({ className, ...props }: ConversationContentProps) => (
  <StickToBottom.Content className={cn("flex flex-col gap-5 p-4", className)} {...props} />
);

export type ConversationEmptyStateProps = ComponentProps<"div"> & {
  title?: string;
  description?: string;
  icon?: React.ReactNode;
};

export const ConversationEmptyState = ({
  className,
  title = "No messages yet",
  description,
  icon,
  children,
  ...props
}: ConversationEmptyStateProps) => (
  <div className={cn("flex size-full flex-col items-center justify-center gap-3 p-6 text-center", className)} {...props}>
    {children ?? (
      <>
        {icon ? (
          <span className="flex size-10 items-center justify-center rounded-full bg-primary-soft text-primary [&_svg]:size-5">{icon}</span>
        ) : null}
        <div className="space-y-1">
          <h3 className="text-sm font-medium">{title}</h3>
          {description ? <p className="text-[13px] text-muted-foreground">{description}</p> : null}
        </div>
      </>
    )}
  </div>
);

export type ConversationScrollButtonProps = ComponentProps<typeof Button>;

export const ConversationScrollButton = ({ className, ...props }: ConversationScrollButtonProps) => {
  const { isAtBottom, scrollToBottom } = useStickToBottomContext();
  const handleScrollToBottom = useCallback(() => {
    scrollToBottom();
  }, [scrollToBottom]);

  return !isAtBottom ? (
    <Button
      className={cn("absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full shadow-elev1", className)}
      onClick={handleScrollToBottom}
      size="icon-sm"
      type="button"
      variant="outline"
      aria-label="Scroll to the latest message"
      {...props}
    >
      <ArrowDown aria-hidden />
    </Button>
  ) : null;
};
