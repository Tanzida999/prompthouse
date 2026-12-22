import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { siteConfig } from "@/config/site";
import { sendEmail } from "@/lib/email";
import { query, transaction } from "@/lib/db";
import { safeNext } from "@/lib/safe-redirect";
import { LoginEmail } from "@/emails/LoginEmail";
import { WelcomeEmail } from "@/emails/WelcomeEmail";

/** Login links work once and expire after an hour. */
const LINK_TTL_SECONDS = 60 * 60;

export const hashToken = (token: string) => createHash("sha256").update(token).digest("base64url");

type LinkArgs = {
  email: string;
  next?: string;
  /** "login" = plain login email; "welcome" = free-prompt welcome email. */
  template?: "login" | "welcome";
  promptTitle?: string;
};

/**
 * Creates a one-time login link and emails it with our branded template
 * (Resend). Only the token's SHA-256 hash is stored. The account itself is
 * created when the link is used, so an unused link creates nothing.
 */
export async function sendLoginLink({ email, next, template = "login", promptTitle }: LinkArgs) {
  const token = randomBytes(32).toString("base64url");
  await query(
    "insert into login_tokens (token_hash, email, expires_at) values ($1, $2, now() + make_interval(secs => $3))",
    [hashToken(token), email.toLowerCase(), LINK_TTL_SECONDS],
  );

  const url = new URL("/auth/callback", siteConfig.url);
  url.searchParams.set("token", token);
  url.searchParams.set("next", safeNext(next));
  const link = url.toString();

  await sendEmail({
    to: email,
    ...(template === "welcome"
      ? { subject: "Your free PromptHouse prompt", react: WelcomeEmail({ url: link, promptTitle }) }
      : { subject: "Your PromptHouse login link", react: LoginEmail({ url: link }) }),
    devHint: `Login link: ${link}`,
  });
}

/**
 * Uses up a login token (atomically: a token can only ever be used once)
 * and returns the user, creating the profile on first login. A new profile
 * inherits the marketing choice made on the free-prompt form, if any.
 */
export async function consumeLoginToken(token: string) {
  return transaction(async (tx) => {
    const [row] = await tx.query<{ email: string }>(
      `update login_tokens set used_at = now()
        where token_hash = $1 and used_at is null and expires_at > now()
        returning email`,
      [hashToken(token)],
    );
    if (!row) return null;
    const [user] = await tx.query<{ id: string }>(
      `insert into profiles (email, marketing_consent, last_login_at)
       values ($1, coalesce((select marketing_consent from email_signups where email = $1), false), now())
       on conflict (email) do update set last_login_at = now()
       returning id`,
      [row.email],
    );
    return user;
  });
}
