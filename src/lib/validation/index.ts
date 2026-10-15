import { z } from "zod";
import { AppError } from "@/lib/errors";

export * from "./common";
export * from "./auth";
export * from "./portal";
export * from "./content";
export * from "./assignments";
export * from "./gamification";
export * from "./class-content";
export * from "./schedule";
export * from "./course";
export * from "./fees";

/**
 * Validate input against a schema, throwing a typed VALIDATION_ERROR (422) with
 * field errors on failure. Used identically by server actions; client forms use
 * the same schemas via @hookform/resolvers for matching messages.
 */
export function parseInput<S extends z.ZodTypeAny>(
  schema: S,
  input: unknown
): z.infer<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const fieldErrors = result.error.flatten().fieldErrors as Record<
      string,
      string[]
    >;
    throw new AppError("VALIDATION_ERROR", "Please fix the highlighted fields.", fieldErrors);
  }
  return result.data;
}
