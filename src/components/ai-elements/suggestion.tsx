"use client";

/**
 * Suggestion — adapted from Vercel AI Elements (registry.ai-sdk.dev, Apache-2.0).
 * Wraps instead of scrolling sideways, which reads better in a narrow panel.
 */

import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type SuggestionsProps = ComponentProps<"div">;

export const Suggestions = ({ className, children, ...props }: SuggestionsProps) => (
  <div className={cn("flex flex-wrap gap-1.5", className)} {...props}>
    {children}
  </div>
);

export type SuggestionProps = Omit<ComponentProps<typeof Button>, "onClick"> & {
  suggestion: string;
  onClick?: (suggestion: string) => void;
};

export const Suggestion = ({ suggestion, onClick, className, variant = "outline", size = "xs", children, ...props }: SuggestionProps) => (
  <Button
    className={cn("h-auto rounded-full px-3 py-1 text-left text-[12px] font-normal whitespace-normal", className)}
    onClick={() => onClick?.(suggestion)}
    size={size}
    type="button"
    variant={variant}
    {...props}
  >
    {children || suggestion}
  </Button>
);
