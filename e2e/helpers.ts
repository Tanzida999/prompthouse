import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

process.loadEnvFile?.(".env.local");

export const APP_URL = "http://localhost:3100";
export const MOCK_URL = "http://localhost:4010";

/** Service-role client for setup/assertions. Local Supabase only (see global-setup). */
export const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** Every address the suite creates starts with "e2e-" so teardown can find it. */
export const testEmail = (label: string) => `e2e-${label}-${randomBytes(4).toString("hex")}@example.com`;

/** Logs in without the email round-trip (the login spec covers that). */
export async function loginAs(page: Page, email: string, next = "/account") {
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !data.properties) throw error ?? new Error("generateLink failed");
  const url = new URL("/auth/callback", APP_URL);
  url.searchParams.set("token_hash", data.properties.hashed_token);
  url.searchParams.set("type", data.properties.verification_type);
  url.searchParams.set("next", next);
  await page.goto(url.toString());
  await page.waitForURL((u) => !u.pathname.startsWith("/auth/"));
  const { data: profile } = await admin.from("profiles").select("id").eq("email", email).single();
  return profile!.id as string;
}

type MockEmail = { to: string[]; subject: string; html: string };

/** Waits for an email in the local outbox and returns it. */
export async function waitForEmail(to: string, subject: RegExp): Promise<MockEmail> {
  let found: MockEmail | undefined;
  await expect
    .poll(
      async () => {
        const list = (await (await fetch(`${MOCK_URL}/__emails?to=${encodeURIComponent(to)}`)).json()) as MockEmail[];
        found = list.find((e) => subject.test(e.subject));
        return Boolean(found);
      },
      { message: `email ${subject} to ${to}`, timeout: 15_000 },
    )
    .toBe(true);
  return found!;
}

/** The login link (auth/callback) inside an email. */
export function loginLinkFrom(html: string) {
  const match = html.match(/href="([^"]*\/auth\/callback\?[^"]+)"/);
  if (!match) throw new Error("no login link in email");
  return match[1].replace(/&amp;/g, "&");
}

export async function promptBySlug(slug: string) {
  const { data } = await admin.from("prompts").select("id, slug, title, tier").eq("slug", slug).single();
  return data!;
}

/** The real (secret) prompt text, read with the service role for assertions. */
export async function secretBody(promptId: string) {
  const { data } = await admin.from("prompt_contents").select("body").eq("prompt_id", promptId).single();
  return data!.body as string;
}

/** A distinctive line from the secret body, to assert it never leaks. */
export const fingerprint = (body: string) =>
  body
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 40)[1] ?? body.slice(0, 60);
