/**
 * Stripe catalog helpers shared by scripts/sync-stripe.ts and the admin
 * "Create Stripe price" action. Pure: no "@/" imports, no server-only,
 * so the Node script can import it directly.
 */
import type Stripe from "stripe";

type Log = (line: string) => void;
type StripeLike = Pick<Stripe, "products" | "prices">;

export async function findProduct(stripe: StripeLike, query: string) {
  const res = await stripe.products.search({ query, limit: 1 });
  return res.data[0] ?? null;
}

/**
 * Returns an active one-time price for `amount`, reusing `existingPriceId`
 * when it still matches. Stripe prices are immutable, so a changed amount
 * means a new price (and the old one is archived).
 */
export async function ensurePrice(
  stripe: StripeLike,
  opts: { productId: string; amount: number; currency: string; existingPriceId: string | null; label: string; dry?: boolean; log?: Log },
) {
  const { productId, amount, currency, existingPriceId, label, dry = false, log = () => {} } = opts;
  if (existingPriceId) {
    try {
      const price = await stripe.prices.retrieve(existingPriceId);
      if (price.active && price.unit_amount === amount && price.currency === currency) {
        log(`  ✓ ${label}: ${existingPriceId} (up to date)`);
        return existingPriceId;
      }
      log(`  ↻ ${label}: price changed → creating a new price`);
      if (!dry) await stripe.prices.update(existingPriceId, { active: false });
    } catch {
      log(`  ! ${label}: stored price ${existingPriceId} not found in this Stripe account`);
    }
  }
  if (dry) {
    log(`  + ${label}: would create price ${amount} ${currency}`);
    return null;
  }
  const price = await stripe.prices.create({ product: productId, currency, unit_amount: amount });
  log(`  + ${label}: created ${price.id}`);
  return price.id;
}

export type CatalogPrompt = {
  id: string;
  title: string;
  short_description: string;
  price_cents: number;
  stripe_price_id: string | null;
};

/** Finds or creates the Product for a prompt (metadata.prompt_id), then ensures its Price. */
export async function ensurePromptPrice(
  stripe: StripeLike,
  prompt: CatalogPrompt,
  currency: string,
  opts: { dry?: boolean; log?: Log } = {},
) {
  const { dry = false } = opts;
  let product = await findProduct(stripe, `metadata['prompt_id']:'${prompt.id}'`);
  if (!product && !dry) {
    product = await stripe.products.create({
      name: prompt.title,
      description: prompt.short_description || undefined,
      metadata: { prompt_id: prompt.id },
    });
  } else if (product && product.name !== prompt.title && !dry) {
    await stripe.products.update(product.id, { name: prompt.title });
  }
  return ensurePrice(stripe, {
    productId: product?.id ?? "",
    amount: prompt.price_cents,
    currency,
    existingPriceId: prompt.stripe_price_id,
    label: prompt.title,
    ...opts,
  });
}
