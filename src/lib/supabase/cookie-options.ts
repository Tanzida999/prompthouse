import type { CookieOptionsWithName } from "@supabase/ssr";

/**
 * Session cookie hardening. The app never reads the session in the browser
 * (all Supabase calls run on the server), so the cookie can be httpOnly:
 * an XSS bug couldn't steal the session token. Secure whenever the site is
 * served over https (always in production).
 */
export const sessionCookieOptions: CookieOptionsWithName = {
  path: "/",
  sameSite: "lax",
  httpOnly: true,
  secure: (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https://"),
};
