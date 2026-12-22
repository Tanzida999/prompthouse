import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { z } from "zod";
import { siteConfig } from "@/config/site";
import { getUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { isSameOrigin } from "@/lib/same-origin";
import { hasServerEnv, serverEnv } from "@/lib/server-env";
import { getStripe } from "@/lib/stripe";
import { query, queryOne } from "@/lib/db";

const bodySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("single"), promptId: z.uuid() }),
  z.object({ kind: z.literal("lifetime") }),
]);

const json = (status: number, body: Record<string, unknown>) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Creates a Stripe Checkout Session for a single prompt or Lifetime.
 * Login required; refuses to sell something the user already owns.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return json(403, { error: "Invalid request origin." });

  const user = await getUser();
  if (!user) return json(401, { error: "Please log in to buy.", loginUrl: "/login" });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json(400, { error: "Invalid request." });
  const input = parsed.data;

  if (!hasServerEnv("STRIPE_SECRET_KEY")) {
    return json(503, { error: "Payments aren’t configured yet." });
  }
  if (!(await rateLimit(`checkout:${user.id}`, 10, 60 * 10))) {
    return json(429, { error: "Too many checkout attempts. Please wait a few minutes." });
  }

  const profile = await queryOne<{ email: string; has_lifetime: boolean; stripe_customer_id: string | null }>(
    "select email, has_lifetime, stripe_customer_id from profiles where id = $1",
    [user.id],
  );
  if (!profile) return json(401, { error: "Please log in again." });

  if (profile.has_lifetime) {
    return json(409, { error: "You already have Lifetime — every prompt is unlocked.", alreadyOwned: true });
  }

  let lineItem: Stripe.Checkout.SessionCreateParams.LineItem;
  let cancelPath = "/pricing";
  let promptId = "";

  if (input.kind === "single") {
    const prompt = await queryOne<{
      id: string; slug: string; title: string; short_description: string; tier: string;
      price_cents: number; stripe_price_id: string | null; is_published: boolean;
    }>(
      "select id, slug, title, short_description, tier, price_cents, stripe_price_id, is_published from prompts where id = $1",
      [input.promptId],
    );
    if (!prompt || !prompt.is_published) return json(404, { error: "Prompt not found." });
    if (prompt.tier === "free") return json(400, { error: "This prompt is free — just log in to unlock it." });

    const owned = await queryOne(
      "select 1 from purchases where user_id = $1 and prompt_id = $2 and status = 'paid'",
      [user.id, prompt.id],
    );
    if (owned) return json(409, { error: "You already own this prompt.", alreadyOwned: true });

    promptId = prompt.id;
    cancelPath = `/library/${prompt.slug}#prompt`;
    lineItem = prompt.stripe_price_id
      ? { price: prompt.stripe_price_id, quantity: 1 }
      : {
          quantity: 1,
          price_data: {
            currency: siteConfig.currency,
            unit_amount: prompt.price_cents,
            product_data: { name: prompt.title, description: prompt.short_description || undefined, metadata: { prompt_id: prompt.id } },
          },
        };
  } else {
    lineItem = hasServerEnv("STRIPE_LIFETIME_PRICE_ID")
      ? { price: serverEnv("STRIPE_LIFETIME_PRICE_ID"), quantity: 1 }
      : {
          quantity: 1,
          price_data: {
            currency: siteConfig.currency,
            unit_amount: siteConfig.pricing.lifetime,
            product_data: { name: "PromptHouse Lifetime", description: "Every prompt, including future releases." },
          },
        };
  }

  const stripe = getStripe();
  try {
    // Reuse one Stripe customer per user.
    let customerId = profile.stripe_customer_id;
    if (!customerId) {
      const customer = await stripe.customers.create(
        { email: profile.email, metadata: { user_id: user.id } },
        { idempotencyKey: `customer-${user.id}` },
      );
      customerId = customer.id;
      await query("update profiles set stripe_customer_id = $1 where id = $2", [customerId, user.id]);
    }

    const metadata = { user_id: user.id, kind: input.kind, prompt_id: promptId };
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer: customerId,
      client_reference_id: user.id,
      line_items: [lineItem],
      metadata,
      payment_intent_data: { metadata },
      allow_promotion_codes: true,
      success_url: `${siteConfig.url}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteConfig.url}${cancelPath}`,
    });
    if (!session.url) throw new Error("Checkout session has no URL");
    return json(200, { url: session.url });
  } catch (err) {
    console.error("[checkout] stripe error", err);
    return json(502, { error: "Couldn’t start checkout. Please try again." });
  }
}
