/**
 * Loader — from Vercel AI Elements (registry.ai-sdk.dev, Apache-2.0), unchanged
 * apart from formatting. A small spinner drawn in the current text colour.
 */
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const SPOKES: [string, number][] = [
  ["M8 0V4", 1],
  ["M8 16V12", 0.5],
  ["M3.29773 1.52783L5.64887 4.7639", 0.9],
  ["M12.7023 1.52783L10.3511 4.7639", 0.1],
  ["M12.7023 14.472L10.3511 11.236", 0.4],
  ["M3.29773 14.472L5.64887 11.236", 0.6],
  ["M15.6085 5.52783L11.8043 6.7639", 0.2],
  ["M0.391602 10.472L4.19583 9.23598", 0.7],
  ["M15.6085 10.4722L11.8043 9.2361", 0.3],
  ["M0.391602 5.52783L4.19583 6.7639", 0.8],
];

export type LoaderProps = HTMLAttributes<HTMLDivElement> & { size?: number };

export const Loader = ({ className, size = 16, ...props }: LoaderProps) => (
  <div className={cn("inline-flex animate-spin items-center justify-center", className)} {...props}>
    <svg height={size} width={size} viewBox="0 0 16 16" strokeLinejoin="round" style={{ color: "currentcolor" }} aria-hidden>
      {SPOKES.map(([d, opacity]) => (
        <path key={d} d={d} opacity={opacity} stroke="currentColor" strokeWidth="1.5" />
      ))}
    </svg>
  </div>
);
