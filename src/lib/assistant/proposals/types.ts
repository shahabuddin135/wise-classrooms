import type { ToolContext, ToolSpec } from "../tool-types";
import type { Notifies, ProposalPayload, ProposalTarget } from "./token";

/**
 * What a proposal tool is made of.
 *
 * prepare() runs when the model calls the tool. It validates, looks the target
 * up through the teacher's own RLS, applies the action's guards early, and
 * describes the change. It never writes.
 *
 * execute() runs only when the teacher approves. It calls an exported server
 * action from src/lib/actions and nothing else, so the approved change goes
 * through the same checks, audit rows, notifications and revalidation as the
 * button on the page.
 */

export type Prepared = {
  op: string;
  input: Record<string, unknown>;
  /** "Create assignment “Loops”": the card's heading. */
  title: string;
  summary: string[];
  warnings: string[];
  notifies: Notifies;
  targets: ProposalTarget[];
  /**
   * Full proposed text the teacher can open on the card: a lesson rewrite is
   * judged by reading it, not by its first line. Shown on the card only; it is
   * not signed, because what runs is the signed input it was copied from.
   */
  details?: ProposalDetail[];
};

export type ProposalDetail = { label: string; text: string };

export type Refusal = { refused: true; why: string; suggestion?: string };

export type Outcome =
  | { ok: true; message: string; links: { label: string; href: string }[]; results?: ItemResult[] }
  | { ok: false; message: string; fieldErrors?: Record<string, string[]>; results?: ItemResult[] };

/** One item of a bulk change, as the card lists it. */
export type ItemResult = { title: string; ok: boolean; message: string };

export type ProposalTool = {
  definition: ToolSpec;
  /** The kind of thing it changes, for the card's colour. */
  kind: "assignment" | "class" | "announcement" | "resource" | "media" | "lesson" | "module";
  label: (input: Record<string, unknown>) => string;
  prepare: (ctx: ToolContext, input: unknown) => Promise<Prepared | Refusal>;
  execute: (payload: ProposalPayload) => Promise<Outcome>;
};

export const refuse = (why: string, suggestion?: string): Refusal => ({ refused: true, why, ...(suggestion ? { suggestion } : {}) });
export const isRefusal = (v: Prepared | Refusal): v is Refusal => "refused" in v;

/** What the browser's card is given. The token is the only thing it sends back. */
export type ProposalCard = {
  proposal_id: string;
  tool: string;
  kind: ProposalTool["kind"];
  op: string;
  title: string;
  summary: string[];
  warnings: string[];
  notifies: Notifies;
  expires_at: number;
  token: string;
  details?: ProposalDetail[];
};
