import type { JSONSchema7 } from "ai";

/**
 * Types shared by the read tools (tools.ts) and the proposal tools
 * (proposals/*), kept apart so neither has to import the other.
 */

export type ToolContext = {
  portalId: string;
  slug: string;
  role: "owner" | "admin" | "student";
  timeZone: string;
  /** The signed-in person asking. Proposals are bound to them. */
  userId: string;
};

/**
 * A tool as every provider understands it: a name, a description and a JSON
 * Schema for its input. Gemini, Groq and Claude each take this shape through
 * the AI SDK, so the classroom's tools are written once.
 */
export type ToolSpec = {
  name: string;
  description: string;
  input_schema: JSONSchema7 & { type: "object"; additionalProperties: false };
};

export const isTeacher = (ctx: Pick<ToolContext, "role">) => ctx.role === "owner" || ctx.role === "admin";

type Schema = ToolSpec["input_schema"];

/**
 * The schema as sent to the model: lenient, so the provider never throws a
 * reply away over the shape of its arguments.
 *
 * Some providers (Groq) check tool arguments against the schema on their side
 * and reject the WHOLE reply when one doesn't match, so the person gets no
 * answer at all. It happened twice in testing: `"module": null` for an optional
 * integer, and a proposal with its `op` left out. So the schema sent out has no
 * `required` list and lets every field be null; a field that must be there says
 * so in its description. Our own Zod validation stays exactly as strict and
 * answers a bad call with a message the model can fix on its next step, which
 * is recoverable, where a provider rejection is not. `withoutNulls` removes the
 * nulls before that validation. Deterministic, so the cached prefix is too.
 */
export function lenientSchema(schema: Schema): Schema {
  const required = new Set(schema.required ?? []);
  const properties = Object.fromEntries(
    Object.entries(schema.properties ?? {}).map(([key, value]) => {
      if (typeof value !== "object" || value === null) return [key, value];
      const prop = { ...(value as Record<string, unknown>) };
      if (typeof prop.type === "string") prop.type = [prop.type, "null"];
      if (Array.isArray(prop.enum) && !prop.enum.includes(null)) prop.enum = [...prop.enum, null];
      if (required.has(key)) prop.description = prop.description ? `Required. ${prop.description}` : "Required.";
      return [key, prop];
    })
  );
  const { required: _drop, ...rest } = schema;
  return { ...rest, properties } as Schema;
}

/**
 * A bad tool call, explained so the model can fix it on its next step. The
 * provider no longer rejects a malformed call (see lenientSchema), so this
 * message is what corrects it: which field, and what was wrong with it.
 */
export function describeZodError(error: { issues: { path: (string | number)[]; message: string; code?: string; received?: unknown }[] }): string {
  const issue = error.issues[0];
  if (!issue) return "Some of that input didn't make sense.";
  const field = issue.path.join(".");
  if (issue.code === "invalid_type" && issue.received === "undefined") return field ? `${field} is required.` : "Something required is missing.";
  return field ? `${field}: ${issue.message}` : issue.message;
}

/** Top-level nulls and empty strings removed: "not given", as the tool expects it. */
export function withoutNulls(input: unknown): unknown {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;
  return Object.fromEntries(Object.entries(input as Record<string, unknown>).filter(([, v]) => v !== null && v !== ""));
}

/** A read-only tool. */
export type ToolDef = {
  definition: ToolSpec;
  run: (input: unknown, ctx: ToolContext) => Promise<unknown>;
  /** A short, human label for the UI while it runs. */
  label: (input: Record<string, unknown>) => string;
  /**
   * Opens one item rather than listing many. These are the ones a model will
   * happily call on every row of a list it just read, so they share a budget.
   */
  detail?: true;
  /**
   * Who is given the tool. Unset means everyone. A tool nobody in a role could
   * use (a teacher has no quiz attempts to review) is left out of that role's
   * set, which also keeps its prefix smaller.
   */
  audience?: "student" | "teacher";
};

export const visibleTo = (t: Pick<ToolDef, "audience">, ctx: Pick<ToolContext, "role">) =>
  !t.audience || (t.audience === "teacher" ? isTeacher(ctx) : !isTeacher(ctx));

/** Short dates ("Sat 12 Sep 20:00") and classroom links, shared by every read. */
export const link = (ctx: Pick<ToolContext, "slug">, path: string) => `/p/${ctx.slug}/${path}`;

export const clip = (s: string | null | undefined, n: number) => {
  const t = (s ?? "").trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
};
