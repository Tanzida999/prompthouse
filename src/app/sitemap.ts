import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { siteConfig } from "@/config/site";
import { getPublishedPrompts } from "@/lib/prompts";

/** Public, indexable pages only (no account, admin, login, checkout or styleguide). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");
  cacheTag("prompts");

  const prompts = await getPublishedPrompts();
  const url = (path: string) => `${siteConfig.url}${path}`;
  const newest = prompts.reduce((max, p) => (p.updated_at > max ? p.updated_at : max), "2026-12-21");

  return [
    { url: url("/"), lastModified: newest, changeFrequency: "weekly", priority: 1 },
    { url: url("/library"), lastModified: newest, changeFrequency: "weekly", priority: 0.9 },
    ...prompts.map((p) => ({
      url: url(`/library/${p.slug}`),
      lastModified: p.updated_at,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    { url: url("/free"), changeFrequency: "monthly", priority: 0.7 },
    { url: url("/pricing"), changeFrequency: "monthly", priority: 0.7 },
    { url: url("/faq"), changeFrequency: "monthly", priority: 0.5 },
    { url: url("/terms"), changeFrequency: "yearly", priority: 0.2 },
    { url: url("/privacy"), changeFrequency: "yearly", priority: 0.2 },
    { url: url("/refunds"), changeFrequency: "yearly", priority: 0.2 },
    { url: url("/tokushoho"), changeFrequency: "yearly", priority: 0.2 },
  ];
}
