import "server-only";
import { z } from "zod";

const schema = {
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  STRIPE_SECRET_KEY: z.string().startsWith("sk_"),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_"),
  STRIPE_LIFETIME_PRICE_ID: z.string().startsWith("price_"),
  RESEND_API_KEY: z.string().startsWith("re_"),
  EMAIL_FROM: z.string().min(3),
} as const;

type Key = keyof typeof schema;

/** Read and validate a server-only secret. Throws a clear error when missing. */
export function serverEnv(key: Key): string {
  const parsed = schema[key].safeParse(process.env[key]);
  if (!parsed.success) {
    throw new Error(`Missing or invalid environment variable ${key}. Add it to .env.local.`);
  }
  return parsed.data;
}

export function hasServerEnv(key: Key) {
  return schema[key].safeParse(process.env[key]).success;
}
