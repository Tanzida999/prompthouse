import "server-only";
import { siteConfig } from "@/config/site";
import { sendEmail } from "@/lib/email";
import { createAdminClient } from "@/lib/supabase/admin";
import { safeNext } from "@/lib/safe-redirect";
import { LoginEmail } from "@/emails/LoginEmail";
import { WelcomeEmail } from "@/emails/WelcomeEmail";

type LinkArgs = {
  email: string;
  next?: string;
  /** "login" = plain login email; "welcome" = free-prompt welcome email. */
  template?: "login" | "welcome";
  promptTitle?: string;
};

/**
 * Creates a one-time login link with Supabase (creating the user if new)
 * and emails it with our own branded template via Resend.
 * The link points at /auth/callback with a hashed token, so it works even if
 * it's opened in a different browser or an email app's in-app browser.
 * Returns the Supabase user id.
 */
export async function sendLoginLink({ email, next, template = "login", promptTitle }: LinkArgs) {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !data?.properties?.hashed_token) {
    throw new Error(`generateLink failed: ${error?.message ?? "no token"}`);
  }

  const url = new URL("/auth/callback", siteConfig.url);
  url.searchParams.set("token_hash", data.properties.hashed_token);
  url.searchParams.set("type", data.properties.verification_type);
  url.searchParams.set("next", safeNext(next));
  const link = url.toString();

  await sendEmail({
    to: email,
    ...(template === "welcome"
      ? { subject: "Your free PromptHouse prompt", react: WelcomeEmail({ url: link, promptTitle }) }
      : { subject: "Your PromptHouse login link", react: LoginEmail({ url: link }) }),
    devHint: `Login link: ${link}`,
  });

  return { userId: data.user?.id ?? null };
}
