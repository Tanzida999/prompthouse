import "server-only";
import type Stripe from "stripe";
import { z } from "zod";
import { siteConfig } from "@/config/site";
import { sendEmail } from "@/lib/email";
import { formatDate, formatPrice } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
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

  const admin = createAdminClient();
  const { data: inserted, error } = await admin
    .from("purchases")
    .upsert(
      {
        user_id,
        prompt_id,
        kind,
        stripe_session_id: session.id,
        stripe_payment_intent: idOf(session.payment_intent),
        amount_cents: session.amount_total ?? 0,
        currency: (session.currency ?? siteConfig.currency).toLowerCase(),
        status: "paid",
      },
      { onConflict: "stripe_session_id", ignoreDuplicates: true },
    )
    .select("id")
    .maybeSingle();

  if (error) {
    // 23505 on the "one active purchase per prompt" index: the user already
    // owns it (e.g. paid twice in two tabs). Access is intact; flag for a refund.
    if (error.code === "23505") {
      console.warn(`[fulfill] duplicate active purchase for ${user_id} (${session.id}) — consider refunding`);
      return { status: "duplicate_owned" as const };
    }
    throw new Error(`purchase insert failed: ${error.message}`);
  }
  if (!inserted) return { status: "already_fulfilled" as const };

  if (kind === "lifetime") {
    const { error: e } = await admin.from("profiles").update({ has_lifetime: true }).eq("id", user_id);
    if (e) throw new Error(`lifetime update failed: ${e.message}`);
  }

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
  const admin = createAdminClient();
  const [{ data: profile }, promptRes] = await Promise.all([
    admin.from("profiles").select("email").eq("id", user_id).single(),
    prompt_id
      ? admin.from("prompts").select("title, slug").eq("id", prompt_id).single()
      : Promise.resolve({ data: null }),
  ]);
  const to = profile?.email || session.customer_details?.email;
  if (!to) return;

  const prompt = promptRes.data;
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
  const admin = createAdminClient();
  const { data: rows, error } = await admin
    .from("purchases")
    .update({ status: "refunded" })
    .eq("stripe_payment_intent", paymentIntentId)
    .eq("status", "paid")
    .select("user_id, kind");
  if (error) throw new Error(`refund update failed: ${error.message}`);

  // Recompute has_lifetime from remaining paid lifetime purchases.
  for (const row of rows ?? []) {
    if (row.kind !== "lifetime") continue;
    const { count } = await admin
      .from("purchases")
      .select("id", { count: "exact", head: true })
      .eq("user_id", row.user_id)
      .eq("kind", "lifetime")
      .eq("status", "paid");
    await admin.from("profiles").update({ has_lifetime: (count ?? 0) > 0 }).eq("id", row.user_id);
  }
  return { status: rows?.length ? ("refunded" as const) : ("no_match" as const) };
}
