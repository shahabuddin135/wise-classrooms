import { z } from "zod";
import { httpUrl, uuid } from "./common";

const title = z.string().trim().min(1, "Add a title.").max(140);
const optText = (max: number) => z.string().trim().max(max).optional();

// ---- Announcements ----
export const announcementCreateSchema = z.object({
  title,
  body: z.string().trim().min(1, "Write something.").max(10000),
  importance: z.enum(["normal", "important", "urgent"]).default("normal"),
  is_pinned: z.boolean().optional(),
  status: z.enum(["draft", "published"]).default("draft"),
  publish_at: z.string().datetime().optional(),
  related_link: httpUrl.optional(),
});
export const announcementUpdateSchema = announcementCreateSchema.partial();

// ---- Resources ----
export const resourceCreateSchema = z
  .object({
    title,
    description: optText(1000),
    resource_type: z.enum([
      "link",
      "document",
      "pdf",
      "presentation",
      "repo",
      "download",
      "tool",
      "website",
    ]),
    url: httpUrl.optional(),
    storage_path: z.string().trim().optional(),
    category: optText(60),
    is_featured: z.boolean().optional(),
    status: z.enum(["draft", "published"]).default("draft"),
    /** The class this belongs to; null = portal-wide. The DB rejects another portal's class. */
    class_session_id: uuid.nullable().optional(),
  })
  .refine((v) => !!v.url || !!v.storage_path, {
    message: "Provide a link or a file.",
    path: ["url"],
  });
export const resourceUpdateSchema = z.object({
  title: title.optional(),
  description: optText(1000),
  category: optText(60),
  is_featured: z.boolean().optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  /** The class this belongs to; null = portal-wide. The DB rejects another portal's class. */
  class_session_id: uuid.nullable().optional(),
});

// ---- Media ----
export const mediaCreateSchema = z
  .object({
    title,
    caption: optText(500),
    media_type: z.enum(["image", "video_file", "embed"]),
    source_url: httpUrl.optional(), // YouTube embed or directly hosted image
    storage_path: z.string().trim().optional(), // required for image/video_file
    category: optText(60),
    status: z.enum(["draft", "published"]).default("draft"),
    class_session_id: uuid.nullable().optional(),
  })
  .superRefine((v, ctx) => {
    const hasSource =
      v.media_type === "embed"
        ? !!v.source_url
        : v.media_type === "image"
          ? !!v.source_url || !!v.storage_path
          : !!v.storage_path;
    if (!hasSource) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide a source for this media.",
        path: [v.media_type === "video_file" ? "storage_path" : "source_url"],
      });
    }
  });
export const mediaUpdateSchema = z
  .object({
    title: title.optional(),
    caption: optText(500),
    media_type: z.enum(["image", "video_file", "embed"]).optional(),
    source_url: httpUrl.nullable().optional(),
    storage_path: z.string().trim().nullable().optional(),
    category: optText(60),
    status: z.enum(["draft", "published", "archived"]).optional(),
    class_session_id: uuid.nullable().optional(),
  })
  .superRefine((v, ctx) => {
    if (!v.media_type) return;
    const hasSource =
      v.media_type === "embed"
        ? !!v.source_url
        : v.media_type === "image"
          ? !!v.source_url || !!v.storage_path
          : !!v.storage_path;
    if (!hasSource) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide a source for this media.",
        path: [v.media_type === "video_file" ? "storage_path" : "source_url"],
      });
    }
  });

// ---- Shared ----
export const reorderSchema = z.object({ ordered_ids: z.array(uuid).min(1).max(500) });

export type AnnouncementCreateInput = z.infer<typeof announcementCreateSchema>;
export type ResourceCreateInput = z.infer<typeof resourceCreateSchema>;
export type MediaCreateInput = z.infer<typeof mediaCreateSchema>;
