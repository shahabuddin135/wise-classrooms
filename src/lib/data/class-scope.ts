/**
 * Which class a content query is scoped to (BE-P8-03).
 *
 * Three states, deliberately distinct:
 *   undefined — no scoping: everything in the portal. This is the default, so
 *               every caller written before classes existed behaves exactly as
 *               it always has.
 *   null      — portal-wide content only (not attached to any class).
 *   string    — the content of one class.
 *
 * `undefined` and `null` must never be conflated: "show me everything" and
 * "show me only the unassigned items" are opposite questions, and collapsing
 * them would silently empty the portal feed or leak class content into it.
 */
export type ClassScope = string | null | undefined;

/** The slice of the Supabase query builder this helper needs. */
type Filterable<T> = {
  is(column: string, value: null): T;
  eq(column: string, value: string): T;
};

export function applyClassScope<T extends Filterable<T>>(query: T, scope: ClassScope): T {
  if (scope === undefined) return query;
  if (scope === null) return query.is("class_session_id", null);
  return query.eq("class_session_id", scope);
}
