// Shared (client + server) catalog types, labels and filter parsing. No secrets here.
import { z } from "@/lib/zod";
import type { PromptRow, PromptTier, PromptTone, PromptType } from "@/lib/types/database";

/** Columns that are safe to send to the browser. Never includes prompt text. */
export const PUBLIC_PROMPT_COLUMNS =
  "id, slug, title, short_description, long_description, type, tier, tone, tags, tools, price_cents, thumbnail_url, preview_video_url, before_video_url, after_video_url, live_demo_url, created_at, updated_at" as const;

export type PublicPrompt = Pick<
  PromptRow,
  | "id" | "slug" | "title" | "short_description" | "long_description" | "type" | "tier" | "tone"
  | "tags" | "tools" | "price_cents" | "thumbnail_url" | "preview_video_url" | "before_video_url"
  | "after_video_url" | "live_demo_url" | "created_at" | "updated_at"
>;

export const typeLabels: Record<PromptType, string> = {
  template: "Template",
  section: "Section",
  "3d": "3D",
  motion: "Motion",
};
export const tierLabels: Record<PromptTier, string> = { free: "Free", premium: "Premium" };
export const toneLabels: Record<PromptTone, string> = { dark: "Dark", light: "Light" };

export const filterSchema = z.object({
  type: z.enum(["all", "template", "section", "3d", "motion"]).catch("all"),
  access: z.enum(["all", "free", "premium"]).catch("all"),
  tone: z.enum(["all", "dark", "light"]).catch("all"),
  q: z.string().trim().max(80).catch(""),
});
export type LibraryFilters = z.infer<typeof filterSchema>;
export const defaultFilters: LibraryFilters = { type: "all", access: "all", tone: "all", q: "" };

export function parseFilters(params: URLSearchParams | Record<string, string | string[] | undefined>): LibraryFilters {
  const get = (k: string) => {
    const v = params instanceof URLSearchParams ? params.get(k) : params[k];
    return Array.isArray(v) ? v[0] : (v ?? undefined);
  };
  return filterSchema.parse({ type: get("type"), access: get("access"), tone: get("tone"), q: get("q") ?? "" });
}

export function filtersToSearch(f: LibraryFilters) {
  const sp = new URLSearchParams();
  if (f.type !== "all") sp.set("type", f.type);
  if (f.access !== "all") sp.set("access", f.access);
  if (f.tone !== "all") sp.set("tone", f.tone);
  if (f.q) sp.set("q", f.q);
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export function applyFilters(prompts: PublicPrompt[], f: LibraryFilters) {
  const q = f.q.toLowerCase();
  return prompts.filter(
    (p) =>
      (f.type === "all" || p.type === f.type) &&
      (f.access === "all" || p.tier === f.access) &&
      (f.tone === "all" || p.tone === f.tone) &&
      (!q ||
        p.title.toLowerCase().includes(q) ||
        p.short_description.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))),
  );
}
