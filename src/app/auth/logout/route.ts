import { NextResponse, type NextRequest } from "next/server";
import { destroySession } from "@/lib/auth";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/session-token";

/** POST-only logout (a GET would let other sites log users out via <img>). */
export async function POST(request: NextRequest) {
  try {
    await destroySession(request.cookies.get(SESSION_COOKIE)?.value);
  } catch (err) {
    console.error("[auth] logout failed", (err as Error).message);
  }
  const res = NextResponse.redirect(new URL("/", request.url), { status: 303 });
  res.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(0));
  return res;
}
