import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { PUBLIC_PROMPT_COLUMNS, type PublicPrompt } from "@/lib/catalog";

/**
 * Public catalog reads. Cached for 60s and tagged so admin edits can
 * refresh them instantly with updateTag("prompts"). Uses the anonymous,
 * cookie-less client: these results are identical for every visitor and
 * never include prompt text.
 */
const CATALOG_LIFE = { stale: 300, revalidate: 60, expire: 60 * 60 * 24 } as const;

export async function getPublishedPrompts(): Promise<PublicPrompt[]> {
  "use cache";
  cacheLife(CATALOG_LIFE);
  cacheTag("prompts");

  const supabase = createPublicClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("prompts")
    .select(PUBLIC_PROMPT_COLUMNS)
    .eq("is_published", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) {
    console.error("[catalog] list failed", error.message);
    return [];
  }
  return data;
}

export async function getPromptBySlug(slug: string): Promise<PublicPrompt | null> {
  "use cache";
  cacheLife(CATALOG_LIFE);
  cacheTag("prompts", `prompt:${slug}`);

  const supabase = createPublicClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("prompts")
    .select(PUBLIC_PROMPT_COLUMNS)
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();
  if (error) console.error("[catalog] get failed", error.message);
  return data ?? null;
}

export async function getNewestPrompts(limit = 6) {
  const all = await getPublishedPrompts();
  return [...all].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
}

/** Same type first, then shared tags, then same tone. */
export async function getRelatedPrompts(prompt: PublicPrompt, limit = 3) {
  const all = await getPublishedPrompts();
  return all
    .filter((p) => p.id !== prompt.id)
    .map((p) => ({
      p,
      score:
        (p.type === prompt.type ? 3 : 0) +
        p.tags.filter((t) => prompt.tags.includes(t)).length +
        (p.tone === prompt.tone ? 1 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ p }) => p);
}

/** The prompt we give away for an email: the newest published free one. */
export async function getFreePrompt(): Promise<PublicPrompt | null> {
  const all = await getPublishedPrompts();
  return (
    all.filter((p) => p.tier === "free").sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null
  );
}

/** Where the free-prompt login link lands: the prompt box of the free prompt. */
export async function getFreePromptPath() {
  const free = await getFreePrompt();
  return free ? `/library/${free.slug}#prompt` : "/library?access=free";
}
