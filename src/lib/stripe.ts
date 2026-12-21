import "server-only";
import Stripe from "stripe";
import { serverEnv } from "@/lib/server-env";

let client: Stripe | null = null;

/**
 * End-to-end tests only: STRIPE_API_BASE points the SDK at the local
 * Stripe stand-in (e2e/mocks/server.ts). Ignored with a live key, so a
 * stray variable can never redirect real payments.
 */
function testApiOverride(secretKey: string): Partial<Stripe.StripeConfig> {
  const base = process.env.STRIPE_API_BASE;
  if (!base || !secretKey.startsWith("sk_test_")) return {};
  const url = new URL(base);
  return {
    host: url.hostname,
    port: Number(url.port || (url.protocol === "https:" ? 443 : 80)),
    protocol: url.protocol === "https:" ? "https" : "http",
  };
}

/** Lazily created so builds work without keys. Server-only. */
export function getStripe() {
  if (!client) {
    const secretKey = serverEnv("STRIPE_SECRET_KEY");
    client = new Stripe(secretKey, {
      appInfo: { name: "PromptHouse" },
      maxNetworkRetries: 2,
      ...testApiOverride(secretKey),
    });
  }
  return client;
}
