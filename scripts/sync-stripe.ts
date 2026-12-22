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
import pg from "pg";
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
// Local: NETLIFY_DB_URL from .env.local. Production: run it with the
// production connection string (Netlify UI → Database → Connect).
const db = new pg.Pool({ connectionString: need("NETLIFY_DB_URL") });
const currency = siteConfig.currency;

async function main() {
  console.log(`Stripe sync (${dry ? "dry run" : "apply"}) — currency ${currency.toUpperCase()}\n`);

  const { rows: prompts } = await db.query<{
    id: string; title: string; short_description: string; price_cents: number; stripe_price_id: string | null;
  }>(
    "select id, title, short_description, price_cents, stripe_price_id from prompts where is_published and tier = 'premium' order by sort_order",
  );

  for (const p of prompts) {
    const priceId = await ensurePromptPrice(stripe, p, currency, { dry, log: console.log });
    if (priceId && priceId !== p.stripe_price_id && !dry) {
      await db.query("update prompts set stripe_price_id = $1 where id = $2", [priceId, p.id]);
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

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => db.end());
