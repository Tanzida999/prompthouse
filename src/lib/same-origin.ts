import "server-only";
import type { NextRequest } from "next/server";

/**
 * CSRF guard for JSON endpoints that act on the user's session:
 * the browser's Origin must match the host the request was sent to.
 */
export function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
