import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSession } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/db";
import { consumeLoginToken } from "@/lib/magic-link";
import { safeNext } from "@/lib/safe-redirect";
import { isSessionConfigured } from "@/lib/session-token";

const schema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  next: z.string().max(512).optional(),
});

/**
 * Magic-link landing: uses up the one-time token, starts a session (httpOnly
 * cookie) and sends the user back to `next`. Invalid, used or expired links
 * go back to /login with a friendly message.
 */
export async function GET(request: NextRequest) {
  const fail = NextResponse.redirect(new URL("/login?error=link", request.url));
  fail.headers.set("Cache-Control", "private, no-store");
  const parsed = schema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success || !isDatabaseConfigured() || !isSessionConfigured()) return fail;

  let user: { id: string } | null = null;
  try {
    user = await consumeLoginToken(parsed.data.token);
  } catch (err) {
    console.error("[auth] login link failed", (err as Error).message);
  }
  if (!user) return fail;

  const session = await createSession(user);
  const res = NextResponse.redirect(new URL(safeNext(parsed.data.next), request.url));
  res.cookies.set(session.name, session.value, session.options);
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
