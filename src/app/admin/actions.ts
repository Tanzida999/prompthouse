"use server";

import { randomUUID } from "node:crypto";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { siteConfig } from "@/config/site";
import { promptFormSchema, uploadRequestSchema, type MediaField } from "@/lib/admin-schema";
import { getAdmin } from "@/lib/auth";
import { hasServerEnv } from "@/lib/server-env";
import { getStripe } from "@/lib/stripe";
import { ensurePromptPrice } from "@/lib/stripe-catalog";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/*
 * Every action re-checks is_admin on the server: the /admin pages being
 * hidden is not a security boundary. Writes go through the user's own
 * Supabase client where possible, so RLS (admins only) applies as well.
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
  const supabase = await createClient();

  let promptId = id;
  let oldSlug: string | null = null;
  if (id) {
    const { data: existing } = await supabase
      .from("prompts")
      .select("slug, price_cents, stripe_price_id")
      .eq("id", id)
      .maybeSingle();
    if (!existing) return { status: "error", message: "That prompt no longer exists." };
    oldSlug = existing.slug;
    // A stored Stripe price is for the old amount: drop it so checkout uses
    // the new amount until "Create Stripe price" is run again.
    const priceChanged = existing.price_cents !== row.price_cents;
    const { error } = await supabase
      .from("prompts")
      .update({ ...row, ...(priceChanged ? { stripe_price_id: null } : {}) })
      .eq("id", id);
    if (error) return dbError(error);
  } else {
    const { data, error } = await supabase.from("prompts").insert(row).select("id").single();
    if (error) return dbError(error);
    promptId = data.id;
  }

  const { data: version, error: bodyError } = await supabase.rpc("admin_save_prompt_body", {
    p_prompt_id: promptId!,
    p_body: body,
  });
  if (bodyError) {
    console.error("[admin] body save failed", bodyError.message);
    return { status: "error", message: "Details saved, but the prompt text couldn’t be saved. Try again." };
  }

  refreshCatalog(oldSlug, row.slug);
  if (!id) redirect(`/admin/prompts/${promptId}?created=1`);
  return { status: "saved", version: version ?? 1, message: `Saved — prompt text is at version ${version}.` };
}

function dbError(error: { code?: string; message: string }): SaveState {
  if (error.code === "23505") {
    return { status: "error", message: "That slug is already used.", fieldErrors: { slug: ["That slug is already used."] } };
  }
  console.error("[admin] prompt save failed", error.message);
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

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("prompts")
    .update({ is_published: parsed.data.published })
    .eq("id", parsed.data.id)
    .select("slug")
    .maybeSingle();
  if (error || !data) return { status: "error", message: "Couldn’t update the prompt." } as const;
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

  const supabase = await createClient();
  const { data: prompt } = await supabase
    .from("prompts")
    .select("id, slug, title, short_description, tier, price_cents, stripe_price_id")
    .eq("id", parsed.data.id)
    .maybeSingle();
  if (!prompt) return { status: "error", message: "Prompt not found." } as const;
  if (prompt.tier !== "premium" || prompt.price_cents <= 0) {
    return { status: "error", message: "Only premium prompts with a price need a Stripe price." } as const;
  }

  try {
    const priceId = await ensurePromptPrice(getStripe(), prompt, siteConfig.currency);
    if (!priceId) throw new Error("no price id");
    if (priceId !== prompt.stripe_price_id) {
      const { error } = await supabase.from("prompts").update({ stripe_price_id: priceId }).eq("id", prompt.id);
      if (error) throw new Error(error.message);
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
// Media upload: a short-lived signed upload URL for one file
// ---------------------------------------------------------------------------

const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif",
  "video/mp4": "mp4", "video/webm": "webm",
};

export async function createUploadUrl(input: { field: MediaField; promptKey: string; contentType: string; size: number }) {
  if (!(await getAdmin())) return { error: FORBIDDEN.message };
  const parsed = uploadRequestSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid file." };
  const { field, promptKey, contentType } = parsed.data;

  // Server-generated path: the client never chooses where the file lands.
  const path = `prompts/${promptKey}/${field.replace(/_url$/, "")}-${randomUUID()}.${EXT[contentType]}`;
  const bucket = createAdminClient().storage.from("prompt-media");
  const { data, error } = await bucket.createSignedUploadUrl(path);
  if (error || !data) {
    console.error("[admin] signed upload url failed", error?.message);
    return { error: "Couldn’t start the upload. Please try again." };
  }
  return { signedUrl: data.signedUrl, publicUrl: bucket.getPublicUrl(path).data.publicUrl };
}
