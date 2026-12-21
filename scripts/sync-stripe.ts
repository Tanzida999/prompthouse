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

async function findProduct(query: string) {
  const res = await stripe.products.search({ query, limit: 1 });
  return res.data[0] ?? null;
}

async function ensurePrice(productId: string, amount: number, existingPriceId: string | null, label: string) {
  if (existingPriceId) {
    try {
      const price = await stripe.prices.retrieve(existingPriceId);
      if (price.active && price.unit_amount === amount && price.currency === currency) {
        console.log(`  ✓ ${label}: ${existingPriceId} (up to date)`);
        return existingPriceId;
      }
      console.log(`  ↻ ${label}: price changed → creating a new price`);
      if (!dry) await stripe.prices.update(existingPriceId, { active: false });
    } catch {
      console.log(`  ! ${label}: stored price ${existingPriceId} not found in this Stripe account`);
    }
  }
  if (dry) {
    console.log(`  + ${label}: would create price ${amount} ${currency}`);
    return null;
  }
  const price = await stripe.prices.create({ product: productId, currency, unit_amount: amount });
  console.log(`  + ${label}: created ${price.id}`);
  return price.id;
}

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
    let product = await findProduct(`metadata['prompt_id']:'${p.id}'`);
    if (!product && !dry) {
      product = await stripe.products.create({
        name: p.title,
        description: p.short_description || undefined,
        metadata: { prompt_id: p.id },
      });
    } else if (product && product.name !== p.title && !dry) {
      await stripe.products.update(product.id, { name: p.title });
    }
    const priceId = await ensurePrice(product?.id ?? "", p.price_cents, p.stripe_price_id, p.title);
    if (priceId && priceId !== p.stripe_price_id && !dry) {
      const { error: e } = await db.from("prompts").update({ stripe_price_id: priceId }).eq("id", p.id);
      if (e) throw e;
    }
  }

  console.log("\nLifetime");
  let lifetime = await findProduct(`metadata['kind']:'lifetime'`);
  if (!lifetime && !dry) {
    lifetime = await stripe.products.create({
      name: `${siteConfig.name} Lifetime`,
      description: "Every prompt, including future releases.",
      metadata: { kind: "lifetime" },
    });
  }
  const lifetimeId = await ensurePrice(
    lifetime?.id ?? "",
    siteConfig.pricing.lifetime,
    process.env.STRIPE_LIFETIME_PRICE_ID || null,
    "Lifetime",
  );
  if (lifetimeId && lifetimeId !== process.env.STRIPE_LIFETIME_PRICE_ID) {
    console.log(`\n→ Set STRIPE_LIFETIME_PRICE_ID=${lifetimeId} in .env.local and in Netlify.`);
  }
  console.log("\nDone.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
