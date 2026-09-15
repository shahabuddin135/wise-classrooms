import { z } from "zod";
import { uuid } from "./common";

/** The content kinds that can belong to a class. Announcements stay portal-wide. */
export const classContentKind = z.enum(["assignment", "resource", "media"]);
export type ClassContentKind = z.infer<typeof classContentKind>;

/**
 * Attach a piece of content to a class, or detach it back to portal-wide.
 * `class_session_id: null` is a meaningful value (detach), not a missing one,
 * so it is `.nullable()` and never `.optional()`.
 */
export const setContentClassSchema = z.object({
  kind: classContentKind,
  id: uuid,
  class_session_id: uuid.nullable(),
});
export type SetContentClassInput = z.infer<typeof setContentClassSchema>;
