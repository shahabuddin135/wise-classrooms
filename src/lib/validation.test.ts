import { describe, it, expect } from "vitest";
import { classCode, slug } from "./validation/common";
import { submitSchema, reviewSchema } from "./validation/assignments";
import { mediaCreateSchema } from "./validation/content";

describe("validation schemas", () => {
  it("classCode normalizes case and rejects ambiguous glyphs", () => {
    expect(classCode.parse("abc234")).toBe("ABC234");
    expect(classCode.safeParse("ABCI23").success).toBe(false); // contains I
    expect(classCode.safeParse("ABC").success).toBe(false); // too short
  });

  it("slug enforces url-safe format", () => {
    expect(slug.parse("AI-Camp-4")).toBe("ai-camp-4");
    expect(slug.safeParse("bad slug!").success).toBe(false);
    expect(slug.safeParse("ab").success).toBe(false);
  });

  it("submit requires at least one response", () => {
    const id = "00000000-0000-0000-0000-000000000000";
    expect(submitSchema.safeParse({ assignment_id: id }).success).toBe(false);
    expect(submitSchema.safeParse({ assignment_id: id, text: "done" }).success).toBe(true);
    // A new version that only keeps files from the last one is still a response.
    expect(submitSchema.safeParse({ assignment_id: id, keep_file_ids: [id] }).success).toBe(true);
    expect(submitSchema.safeParse({ assignment_id: id, keep_file_ids: ["not-a-uuid"] }).success).toBe(false);
  });

  it("review requires a reason when bonus XP is given", () => {
    const id = "00000000-0000-0000-0000-000000000000";
    expect(
      reviewSchema.safeParse({ submission_id: id, decision: "approve", message: "great", bonus_xp: 10 }).success
    ).toBe(false);
    expect(
      reviewSchema.safeParse({
        submission_id: id,
        decision: "approve",
        message: "great",
        bonus_xp: 10,
        bonus_reason: "creative solution",
      }).success
    ).toBe(true);
  });

  it("media accepts YouTube, image URLs, and uploaded image paths", () => {
    const common = { title: "Class photo", status: "published" };
    expect(
      mediaCreateSchema.safeParse({
        ...common,
        media_type: "image",
        source_url: "https://images.example.com/photo?id=1",
      }).success
    ).toBe(true);
    expect(
      mediaCreateSchema.safeParse({
        ...common,
        media_type: "image",
        storage_path: "portal-id/media/photo.webp",
      }).success
    ).toBe(true);
    expect(
      mediaCreateSchema.safeParse({ ...common, media_type: "embed" }).success
    ).toBe(false);
  });
});
