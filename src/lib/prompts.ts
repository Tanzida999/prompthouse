import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { isDatabaseConfigured, query } from "@/lib/db";
import { PUBLIC_PROMPT_COLUMNS, type PublicPrompt } from "@/lib/catalog";

/**
 * Public catalog reads. Cached for 60s and tagged so admin edits can
 * refresh them instantly with updateTag("prompts"). These results are
 * identical for every visitor and select only public columns (never the
 * prompt text), so they're safe in a shared cache.
 */
const CATALOG_LIFE = { stale: 300, revalidate: 60, expire: 60 * 60 * 24 } as const;

export async function getPublishedPrompts(): Promise<PublicPrompt[]> {
  "use cache";
  cacheLife(CATALOG_LIFE);
  cacheTag("prompts");

  if (!isDatabaseConfigured()) return [];
  try {
    return await query<PublicPrompt>(
      `select ${PUBLIC_PROMPT_COLUMNS} from prompts where is_published order by sort_order asc, created_at desc`,
    );
  } catch (err) {
    console.error("[catalog] list failed", (err as Error).message);
    return [];
  }
}

export async function getPromptBySlug(slug: string): Promise<PublicPrompt | null> {
  "use cache";
  cacheLife(CATALOG_LIFE);
  cacheTag("prompts", `prompt:${slug}`);

  if (!isDatabaseConfigured()) return null;
  try {
    const rows = await query<PublicPrompt>(
      `select ${PUBLIC_PROMPT_COLUMNS} from prompts where slug = $1 and is_published`,
      [slug],
    );
    return rows[0] ?? null;
  } catch (err) {
    console.error("[catalog] get failed", (err as Error).message);
    return null;
  }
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
