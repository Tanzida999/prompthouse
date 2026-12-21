/**
 * Creates any missing Stripe products/prices and saves their ids.
 *
 *   npm run stripe:sync            # apply
 *   npm run stripe:sync -- --dry   # show what would change
 *
 * - Every published premium prompt gets a Product (metadata.prompt_id) and a
 *   one-time Price matching prompts.price_cents. If the amount changed, a new
 *   Price is created and the old one archived (Stripe prices are immutable).
 * - Lifetime gets a Product (metadata.kind = "lifetime"); copy the printed
 *   price id into STRIPE_LIFETIME_PRICE_ID.
 * Safe to run repeatedly.
 */
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { siteConfig } from "../src/config/site.ts";
import { ensurePrice, ensurePromptPrice, findProduct } from "../src/lib/stripe-catalog.ts";

const dry = process.argv.includes("--dry");
const need = (k: string) => {
  const v = process.env[k];
  if (!v) {
    console.error(`Missing ${k}. Run with: node --env-file=.env.local scripts/sync-stripe.ts`);
    process.exit(1);
  }
  return v;
};

const stripe = new Stripe(need("STRIPE_SECRET_KEY"));
const db = createClient(need("NEXT_PUBLIC_SUPABASE_URL"), need("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false },
});
const currency = siteConfig.currency;

async function main() {
  console.log(`Stripe sync (${dry ? "dry run" : "apply"}) — currency ${currency.toUpperCase()}\n`);

  const { data: prompts, error } = await db
    .from("prompts")
    .select("id, title, short_description, price_cents, stripe_price_id")
    .eq("is_published", true)
    .eq("tier", "premium")
    .order("sort_order");
  if (error) throw error;

  for (const p of prompts ?? []) {
    const priceId = await ensurePromptPrice(stripe, p, currency, { dry, log: console.log });
    if (priceId && priceId !== p.stripe_price_id && !dry) {
      const { error: e } = await db.from("prompts").update({ stripe_price_id: priceId }).eq("id", p.id);
      if (e) throw e;
    }
  }

  console.log("\nLifetime");
  let lifetime = await findProduct(stripe, `metadata['kind']:'lifetime'`);
  if (!lifetime && !dry) {
    lifetime = await stripe.products.create({
      name: `${siteConfig.name} Lifetime`,
      description: "Every prompt, including future releases.",
      metadata: { kind: "lifetime" },
    });
  }
  const lifetimeId = await ensurePrice(stripe, {
    productId: lifetime?.id ?? "",
    amount: siteConfig.pricing.lifetime,
    currency,
    existingPriceId: process.env.STRIPE_LIFETIME_PRICE_ID || null,
    label: "Lifetime",
    dry,
    log: console.log,
  });
  if (lifetimeId && lifetimeId !== process.env.STRIPE_LIFETIME_PRICE_ID) {
    console.log(`\n→ Set STRIPE_LIFETIME_PRICE_ID=${lifetimeId} in .env.local and in Netlify.`);
  }
  console.log("\nDone.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
