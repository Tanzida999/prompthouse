"use server";

import { randomUUID } from "node:crypto";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { siteConfig } from "@/config/site";
import { mediaKeySchema, promptFormSchema, uploadRequestSchema, type MediaField } from "@/lib/admin-schema";
import { getAdmin } from "@/lib/auth";
import { hasServerEnv } from "@/lib/server-env";
import { getStripe } from "@/lib/stripe";
import { ensurePromptPrice } from "@/lib/stripe-catalog";
import { pgCode, query, queryOne, transaction } from "@/lib/db";
import { CHUNK_SIZE, readChunk, readManifest, writeManifest } from "@/lib/media-store";

/*
 * Every action re-checks is_admin on the server: the /admin pages being
 * hidden is not a security boundary. All SQL is parameterized.
 */

const FORBIDDEN = { status: "error", message: "You don’t have permission to do that." } as const;

function refreshCatalog(...slugs: (string | null | undefined)[]) {
  updateTag("prompts");
  for (const slug of new Set(slugs)) if (slug) updateTag(`prompt:${slug}`);
}

// ---------------------------------------------------------------------------
// Create / update a prompt (+ body, version bump)
// ---------------------------------------------------------------------------

export type SaveState =
  | { status: "idle" }
  | { status: "saved"; version: number; message: string }
  | { status: "error"; message: string; fieldErrors?: Record<string, string[] | undefined> };

const FORM_KEYS = [
  "id", "title", "slug", "short_description", "long_description", "type", "tier", "tone", "tags", "tools",
  "price", "sort_order", "thumbnail_url", "preview_video_url", "before_video_url", "after_video_url",
  "live_demo_url", "is_published", "body",
] as const;

export async function savePrompt(_prev: SaveState, formData: FormData): Promise<SaveState> {
  if (!(await getAdmin())) return FORBIDDEN;

  const raw = Object.fromEntries(
    FORM_KEYS.map((k) => {
      const v = formData.get(k);
      return [k, typeof v === "string" ? v : k === "is_published" ? undefined : ""];
    }),
  );
  const parsed = promptFormSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }
  const { id, body, price, ...fields } = parsed.data;
  const row = { ...fields, price_cents: price };
  const COLS = [
    "title", "slug", "short_description", "long_description", "type", "tier", "tone", "tags", "tools",
    "price_cents", "sort_order", "thumbnail_url", "preview_video_url", "before_video_url", "after_video_url",
    "live_demo_url", "is_published",
  ] as const;
  const values = COLS.map((c) => row[c]);

  let promptId = id;
  let oldSlug: string | null = null;
  let version: number;
  try {
    const result = await transaction(async (tx) => {
      if (id) {
        const [existing] = await tx.query<{ slug: string; price_cents: number }>(
          "select slug, price_cents from prompts where id = $1 for update",
          [id],
        );
        if (!existing) return null;
        oldSlug = existing.slug;
        // A stored Stripe price is for the old amount: drop it so checkout uses
        // the new amount until "Create Stripe price" is run again.
        const priceChanged = existing.price_cents !== row.price_cents;
        await tx.query(
          `update prompts set ${COLS.map((c, i) => `${c} = $${i + 2}`).join(", ")}
             ${priceChanged ? ", stripe_price_id = null" : ""}
           where id = $1`,
          [id, ...values],
        );
      } else {
        const [created] = await tx.query<{ id: string }>(
          `insert into prompts (${COLS.join(", ")}) values (${COLS.map((_, i) => `$${i + 1}`).join(", ")}) returning id`,
          values,
        );
        promptId = created.id;
      }
      const [saved] = await tx.query<{ version: number }>("select save_prompt_body($1, $2) as version", [promptId, body]);
      return saved.version;
    });
    if (result === null) return { status: "error", message: "That prompt no longer exists." };
    version = result;
  } catch (err) {
    return dbError(err);
  }

  refreshCatalog(oldSlug, row.slug);
  if (!id) redirect(`/admin/prompts/${promptId}?created=1`);
  return { status: "saved", version, message: `Saved — prompt text is at version ${version}.` };
}

function dbError(error: unknown): SaveState {
  if (pgCode(error) === "23505") {
    return { status: "error", message: "That slug is already used.", fieldErrors: { slug: ["That slug is already used."] } };
  }
  console.error("[admin] prompt save failed", (error as Error).message);
  return { status: "error", message: "Couldn’t save the prompt. Please try again." };
}

// ---------------------------------------------------------------------------
// Publish toggle
// ---------------------------------------------------------------------------

const publishSchema = z.object({ id: z.uuid(), published: z.boolean() });

export async function setPublished(input: { id: string; published: boolean }) {
  if (!(await getAdmin())) return FORBIDDEN;
  const parsed = publishSchema.safeParse(input);
  if (!parsed.success) return { status: "error", message: "Invalid request." } as const;

  const data = await queryOne<{ slug: string }>(
    "update prompts set is_published = $2 where id = $1 returning slug",
    [parsed.data.id, parsed.data.published],
  ).catch(() => null);
  if (!data) return { status: "error", message: "Couldn’t update the prompt." } as const;
  refreshCatalog(data.slug);
  return { status: "ok", published: parsed.data.published } as const;
}

// ---------------------------------------------------------------------------
// Stripe price
// ---------------------------------------------------------------------------

export async function createStripePrice(input: { id: string }) {
  if (!(await getAdmin())) return FORBIDDEN;
  const parsed = z.object({ id: z.uuid() }).safeParse(input);
  if (!parsed.success) return { status: "error", message: "Invalid request." } as const;
  if (!hasServerEnv("STRIPE_SECRET_KEY")) {
    return { status: "error", message: "Stripe isn’t configured (STRIPE_SECRET_KEY is missing)." } as const;
  }

  const prompt = await queryOne<{
    id: string; slug: string; title: string; short_description: string; tier: string;
    price_cents: number; stripe_price_id: string | null;
  }>("select id, slug, title, short_description, tier, price_cents, stripe_price_id from prompts where id = $1", [
    parsed.data.id,
  ]);
  if (!prompt) return { status: "error", message: "Prompt not found." } as const;
  if (prompt.tier !== "premium" || prompt.price_cents <= 0) {
    return { status: "error", message: "Only premium prompts with a price need a Stripe price." } as const;
  }

  try {
    const priceId = await ensurePromptPrice(getStripe(), prompt, siteConfig.currency);
    if (!priceId) throw new Error("no price id");
    if (priceId !== prompt.stripe_price_id) {
      await query("update prompts set stripe_price_id = $1 where id = $2", [priceId, prompt.id]);
      refreshCatalog(prompt.slug);
    }
    return {
      status: "ok",
      priceId,
      message: priceId === prompt.stripe_price_id ? "Stripe price is already up to date." : `Created Stripe price ${priceId}.`,
    } as const;
  } catch (err) {
    console.error("[admin] stripe price failed", err);
    return { status: "error", message: "Stripe rejected the request. Check the server log." } as const;
  }
}

// ---------------------------------------------------------------------------
// Media upload (chunked, see src/lib/media-store.ts)
//   1. startUpload: the server picks the storage key
//   2. the browser POSTs each 4 MiB chunk to /api/admin/media?key=…&part=n
//   3. finishUpload: checks every chunk arrived, returns the /media URL
// ---------------------------------------------------------------------------

const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif",
  "video/mp4": "mp4", "video/webm": "webm",
};

export async function startUpload(input: { field: MediaField; promptKey: string; contentType: string; size: number }) {
  if (!(await getAdmin())) return { error: FORBIDDEN.message };
  const parsed = uploadRequestSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid file." };
  const { field, promptKey, contentType, size } = parsed.data;

  // Server-generated key: the client never chooses where the file lands.
  const key = `prompts/${promptKey}/${field.replace(/_url$/, "")}-${randomUUID()}.${EXT[contentType]}`;
  try {
    await writeManifest(key, {
      contentType,
      size,
      chunks: Math.ceil(size / CHUNK_SIZE),
      complete: false,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[admin] upload start failed", err);
    return { error: "Couldn’t start the upload. Please try again." };
  }
  return { key, chunkSize: CHUNK_SIZE };
}

export async function finishUpload(input: { key: string }) {
  if (!(await getAdmin())) return { error: FORBIDDEN.message };
  const parsed = mediaKeySchema.safeParse(input.key);
  if (!parsed.success) return { error: "Invalid upload." };
  const key = parsed.data;
  const manifest = await readManifest(key);
  if (!manifest) return { error: "Upload not found. Please try again." };
  if (!manifest.complete) {
    for (let i = 0; i < manifest.chunks; i++) {
      if (!(await readChunk(key, i))) return { error: "Part of the file is missing. Please upload it again." };
    }
    await writeManifest(key, { ...manifest, complete: true });
  }
  return { url: `/media/${key}` };
}
