import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { fulfillCheckoutSession, handleChargeRefunded, handleDisputeClosed } from "@/lib/fulfillment";
import { serverEnv } from "@/lib/server-env";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Stripe webhook. Verifies the signature against the RAW body, then
 * handles each event at most once (stripe_events log) — and every handler
 * is idempotent on its own, so a retry after a crash is safe too.
 * Returns 5xx on failure so Stripe retries.
 */
export async function POST(request: NextRequest) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  const raw = await request.text();
  let event: Stripe.Event;
  try {
    event = await getStripe().webhooks.constructEventAsync(raw, signature, serverEnv("STRIPE_WEBHOOK_SECRET"));
  } catch (err) {
    console.warn("[webhook] signature verification failed", (err as Error).message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: seen } = await admin.from("stripe_events").select("id").eq("id", event.id).maybeSingle();
  if (seen) return NextResponse.json({ received: true, duplicate: true });

  try {
    let result: unknown = { status: "ignored" };
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        result = await fulfillCheckoutSession(event.data.object);
        break;
      case "charge.refunded":
        result = await handleChargeRefunded(event.data.object);
        break;
      case "charge.dispute.closed":
        result = await handleDisputeClosed(event.data.object);
        break;
    }
    await admin.from("stripe_events").upsert({ id: event.id, type: event.type }, { onConflict: "id", ignoreDuplicates: true });
    return NextResponse.json({ received: true, result });
  } catch (err) {
    console.error(`[webhook] ${event.type} ${event.id} failed`, err);
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }
}
