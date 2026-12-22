import { expect, type Page } from "@playwright/test";
import { createHash, randomBytes } from "node:crypto";
import pg from "pg";

process.loadEnvFile?.(".env.local");

export const APP_URL = "http://localhost:3100";
export const MOCK_URL = "http://localhost:4010";

/** Direct database access for setup/assertions. Local database only (see global-setup). */
export const pool = new pg.Pool({ connectionString: process.env.NETLIFY_DB_URL, max: 4 });

export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []) {
  return (await pool.query(text, params)).rows as T[];
}

/** Every address the suite creates starts with "e2e-" so teardown can find it. */
export const testEmail = (label: string) => `e2e-${label}-${randomBytes(4).toString("hex")}@example.com`;

/** Logs in without the email round-trip (the login spec covers that). */
export async function loginAs(page: Page, email: string, next = "/account") {
  const token = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(token).digest("base64url");
  await sql("insert into login_tokens (token_hash, email, expires_at) values ($1, $2, now() + interval '10 minutes')", [
    hash,
    email.toLowerCase(),
  ]);
  const url = new URL("/auth/callback", APP_URL);
  url.searchParams.set("token", token);
  url.searchParams.set("next", next);
  await page.goto(url.toString());
  await page.waitForURL((u) => !u.pathname.startsWith("/auth/"));
  const [profile] = await sql<{ id: string }>("select id from profiles where email = $1", [email.toLowerCase()]);
  return profile.id;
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
  const [row] = await sql<{ id: string; slug: string; title: string; tier: string }>(
    "select id, slug, title, tier from prompts where slug = $1",
    [slug],
  );
  return row;
}

/** The real (secret) prompt text, read directly for assertions. */
export async function secretBody(promptId: string) {
  const [row] = await sql<{ body: string }>("select body from prompt_contents where prompt_id = $1", [promptId]);
  return row.body;
}

/** A distinctive line from the secret body, to assert it never leaks. */
export const fingerprint = (body: string) =>
  body
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 40)[1] ?? body.slice(0, 60);
