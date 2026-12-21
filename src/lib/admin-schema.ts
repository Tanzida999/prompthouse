// Admin input validation (server actions). Shared constants are safe for the client.
import { z } from "@/lib/zod";
import { siteConfig, ZERO_DECIMAL_CURRENCIES } from "@/config/site";

export const MEDIA_MAX_BYTES = 30 * 1024 * 1024; // matches the Storage bucket limit
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"] as const;
export const VIDEO_TYPES = ["video/mp4", "video/webm"] as const;
export const MEDIA_FIELDS = {
  thumbnail_url: { label: "Thumbnail / poster", accept: IMAGE_TYPES },
  preview_video_url: { label: "Preview video (card hover)", accept: VIDEO_TYPES },
  before_video_url: { label: "Before video", accept: VIDEO_TYPES },
  after_video_url: { label: "After video", accept: VIDEO_TYPES },
} as const;
export type MediaField = keyof typeof MEDIA_FIELDS;

export const BODY_MAX = 200_000;

const minorPerMajor = ZERO_DECIMAL_CURRENCIES.has(siteConfig.currency) ? 1 : 100;
/** Converts a price typed in major units ("29" or "29.50") into the smallest unit. */
export const toMinor = (major: number) => Math.round(major * minorPerMajor);
export const toMajor = (minor: number) => minor / minorPerMajor;

const supabaseOrigin = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : null;
  } catch {
    return null;
  }
})();

/** Media must be a site path (/seed/x.svg) or a file in our public Storage bucket. */
const mediaUrl = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (v) => {
      if (v === "") return true;
      if (v.startsWith("/") && !v.startsWith("//") && !v.includes("..")) return true;
      try {
        const u = new URL(v);
        return supabaseOrigin !== null && u.origin === supabaseOrigin && u.pathname.startsWith("/storage/v1/object/public/prompt-media/");
      } catch {
        return false;
      }
    },
    { message: "Use an uploaded file or a path starting with /." },
  )
  .transform((v) => (v === "" ? null : v));

const httpUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => v === "" || /^https?:\/\//i.test(v), { message: "Must start with https://" })
  .pipe(z.union([z.literal(""), z.url()]))
  .transform((v) => (v === "" ? null : v));

const list = (max: number) =>
  z
    .string()
    .max(1000)
    .transform((v) => [...new Set(v.split(",").map((s) => s.trim()).filter(Boolean))])
    .pipe(z.array(z.string().max(40, "Each item must be 40 characters or fewer.")).max(max, `At most ${max} items.`));

export const promptFormSchema = z.object({
  id: z.union([z.literal(""), z.uuid()]).transform((v) => v || null),
  title: z.string().trim().min(1, "Title is required.").max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(80)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Lowercase letters, numbers and single dashes only."),
  short_description: z.string().trim().max(280),
  long_description: z.string().trim().max(10_000),
  type: z.enum(["template", "section", "3d", "motion"]),
  tier: z.enum(["free", "premium"]),
  tone: z.enum(["dark", "light"]),
  tags: list(12),
  tools: list(8),
  price: z.coerce.number({ message: "Enter a price." }).min(0).max(100_000).transform(toMinor),
  sort_order: z.coerce.number().int().min(-10_000).max(10_000),
  thumbnail_url: mediaUrl,
  preview_video_url: mediaUrl,
  before_video_url: mediaUrl,
  after_video_url: mediaUrl,
  live_demo_url: httpUrl,
  is_published: z.literal("on").optional().transform((v) => v === "on"),
  body: z
    .string()
    .max(BODY_MAX, `The prompt can be at most ${BODY_MAX.toLocaleString("en-US")} characters.`)
    .refine((v) => v.trim().length > 0, "The prompt text is required."),
});
export type PromptFormInput = z.output<typeof promptFormSchema>;

export const uploadRequestSchema = z
  .object({
    field: z.enum(Object.keys(MEDIA_FIELDS) as [MediaField, ...MediaField[]]),
    promptKey: z.union([z.uuid(), z.literal("new")]),
    contentType: z.string().max(100),
    size: z.number().int().positive().max(MEDIA_MAX_BYTES, "Files can be at most 30 MB."),
  })
  .refine((v) => (MEDIA_FIELDS[v.field].accept as readonly string[]).includes(v.contentType), {
    message: "That file type isn’t allowed here.",
    path: ["contentType"],
  });
