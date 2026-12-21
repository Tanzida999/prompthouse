import "server-only";
import Stripe from "stripe";
import { serverEnv } from "@/lib/server-env";

let client: Stripe | null = null;

/** Lazily created so builds work without keys. Server-only. */
export function getStripe() {
  if (!client) {
    client = new Stripe(serverEnv("STRIPE_SECRET_KEY"), {
      appInfo: { name: "PromptHouse" },
      maxNetworkRetries: 2,
    });
  }
  return client;
}
