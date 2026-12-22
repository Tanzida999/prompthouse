import "server-only";
import type Stripe from "stripe";
import { z } from "zod";
import { siteConfig } from "@/config/site";
import { sendEmail } from "@/lib/email";
import { formatDate, formatPrice } from "@/lib/format";
import { pgCode, queryOne, transaction } from "@/lib/db";
import { ReceiptEmail } from "@/emails/ReceiptEmail";
import type { Currency } from "@/config/site";

/** Metadata we attach to every Checkout Session (validated on the way back). */
export const checkoutMetadataSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("single"), user_id: z.uuid(), prompt_id: z.uuid() }),
  z.object({ kind: z.literal("lifetime"), user_id: z.uuid(), prompt_id: z.literal("").optional() }),
]);

function idOf(v: string | { id: string } | null | undefined) {
  return typeof v === "string" ? v : (v?.id ?? null);
}

/**
 * Records a paid Checkout Session. Idempotent: the unique stripe_session_id
 * means replays (Stripe retries, duplicate events) insert nothing and send
 * no second receipt.
 */
export async function fulfillCheckoutSession(session: Stripe.Checkout.Session) {
  if (session.payment_status !== "paid") return { status: "not_paid" as const };

  const meta = checkoutMetadataSchema.safeParse(session.metadata ?? {});
  if (!meta.success) {
    // Not created by this app (e.g. a Payment Link). Acknowledge so Stripe doesn't retry forever.
    console.warn(`[fulfill] ignoring session ${session.id}: missing/invalid PromptHouse metadata`);
    return { status: "ignored_foreign" as const };
  }
  const { kind, user_id } = meta.data;
  const prompt_id = meta.data.kind === "single" ? meta.data.prompt_id : null;

  let inserted: boolean;
  try {
    inserted = await transaction(async (tx) => {
      const rows = await tx.query(
        `insert into purchases
           (user_id, prompt_id, kind, stripe_session_id, stripe_payment_intent, amount_cents, currency, status)
         values ($1, $2, $3, $4, $5, $6, $7, 'paid')
         on conflict (stripe_session_id) do nothing
         returning id`,
        [
          user_id,
          prompt_id,
          kind,
          session.id,
          idOf(session.payment_intent),
          session.amount_total ?? 0,
          (session.currency ?? siteConfig.currency).toLowerCase(),
        ],
      );
      if (rows.length && kind === "lifetime") {
        await tx.query("update profiles set has_lifetime = true where id = $1", [user_id]);
      }
      return rows.length > 0;
    });
  } catch (err) {
    // 23505 on the "one active purchase per prompt" index: the user already
    // owns it (e.g. paid twice in two tabs). Access is intact; flag for a refund.
    if (pgCode(err) === "23505") {
      console.warn(`[fulfill] duplicate active purchase for ${user_id} (${session.id}) — consider refunding`);
      return { status: "duplicate_owned" as const };
    }
    throw new Error(`purchase insert failed: ${(err as Error).message}`);
  }
  if (!inserted) return { status: "already_fulfilled" as const };

  // Receipt — failures are logged, never fail the webhook (purchase is saved).
  try {
    await sendReceipt({ session, kind, user_id, prompt_id });
  } catch (err) {
    console.error("[fulfill] receipt email failed", err);
  }
  return { status: "fulfilled" as const };
}

async function sendReceipt({
  session,
  kind,
  user_id,
  prompt_id,
}: {
  session: Stripe.Checkout.Session;
  kind: "single" | "lifetime";
  user_id: string;
  prompt_id: string | null;
}) {
  const [profile, prompt] = await Promise.all([
    queryOne<{ email: string }>("select email from profiles where id = $1", [user_id]),
    prompt_id
      ? queryOne<{ title: string; slug: string }>("select title, slug from prompts where id = $1", [prompt_id])
      : Promise.resolve(null),
  ]);
  const to = profile?.email || session.customer_details?.email;
  if (!to) return;

  const itemName = kind === "lifetime" ? "PromptHouse Lifetime" : (prompt?.title ?? "Prompt");
  const openUrl = new URL(kind === "lifetime" || !prompt ? "/library" : `/library/${prompt.slug}#prompt`, siteConfig.url).toString();
  const currency = (session.currency ?? siteConfig.currency) as Currency;

  await sendEmail({
    to,
    subject: `Your receipt — ${itemName}`,
    react: ReceiptEmail({
      itemName,
      amount: formatPrice(session.amount_total ?? 0, currency),
      date: formatDate(new Date(session.created * 1000).toISOString()),
      orderId: session.id,
      openUrl,
      isLifetime: kind === "lifetime",
    }),
    devHint: `Receipt for ${itemName} → ${openUrl}`,
  });
}

/**
 * Removes access when a payment is fully refunded. Partial refunds keep access.
 */
export async function handleChargeRefunded(charge: Stripe.Charge) {
  const fullyRefunded = charge.refunded || charge.amount_refunded >= charge.amount;
  const pi = idOf(charge.payment_intent);
  if (!fullyRefunded || !pi) return { status: "ignored" as const };
  return revokeAccess(pi);
}

/**
 * A chargeback the merchant lost is a forced refund: remove access too.
 * (An open or won dispute keeps access.)
 */
export async function handleDisputeClosed(dispute: Stripe.Dispute) {
  const pi = idOf(dispute.payment_intent);
  if (dispute.status !== "lost" || !pi) return { status: "ignored" as const };
  return revokeAccess(pi);
}

/** Marks the purchases of a payment as refunded and recomputes Lifetime. Idempotent. */
async function revokeAccess(paymentIntentId: string) {
  const rows = await transaction(async (tx) => {
    const updated = await tx.query<{ user_id: string; kind: string }>(
      `update purchases set status = 'refunded'
        where stripe_payment_intent = $1 and status = 'paid'
        returning user_id, kind`,
      [paymentIntentId],
    );
    // Recompute has_lifetime from remaining paid lifetime purchases.
    for (const row of updated) {
      if (row.kind !== "lifetime") continue;
      await tx.query(
        `update profiles set has_lifetime = exists (
           select 1 from purchases where user_id = $1 and kind = 'lifetime' and status = 'paid'
         ) where id = $1`,
        [row.user_id],
      );
    }
    return updated;
  });
  return { status: rows.length ? ("refunded" as const) : ("no_match" as const) };
}
