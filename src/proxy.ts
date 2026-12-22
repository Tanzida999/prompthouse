import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-redirect";
import { isDatabaseConfigured, pool } from "@/lib/db-pool";
import { SESSION_COOKIE, hashSessionId, verifySession, type SessionPayload } from "@/lib/session-token";

const LOGIN_REQUIRED = ["/account"];

/** Admin check for /admin requests only (one indexed query). */
async function isAdminSession(session: SessionPayload | null) {
  if (!session || !isDatabaseConfigured()) return false;
  try {
    const { rows } = await pool().query(
      `select 1 from sessions s join profiles p on p.id = s.user_id
        where s.id_hash = $1 and s.user_id = $2 and s.expires_at > now() and p.is_admin`,
      [await hashSessionId(session.s), session.u],
    );
    return rows.length > 0;
  } catch (err) {
    console.error("[proxy] admin check failed", (err as Error).message);
    return false;
  }
}

/**
 * Routing gate. Login redirects use only the signed cookie (no database
 * call); /admin also checks the database. Pages, server actions and route
 * handlers always re-check the session and admin flag themselves
 * (src/lib/auth.ts): this gate only shapes routing.
 */
export async function proxy(request: NextRequest) {
  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
  const { pathname, search } = request.nextUrl;

  // Admin area: anyone who isn't an admin gets a real 404, so the route
  // doesn't appear to exist. (Pages and server actions check again.)
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (!(await isAdminSession(session))) {
      // Server action POSTs etc.: a bare 404, nothing is executed.
      if (request.method !== "GET" && request.method !== "HEAD") return new NextResponse(null, { status: 404 });
      const url = request.nextUrl.clone();
      url.pathname = "/_not-found-admin";
      url.search = "";
      return NextResponse.rewrite(url, { status: 404 });
    }
  }

  if (!session && LOGIN_REQUIRED.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  // Already logged in: skip the login page.
  if (session && pathname === "/login") {
    return NextResponse.redirect(new URL(safeNext(request.nextUrl.searchParams.get("next")), request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Everything except static assets, images, media and the Stripe webhook.
    "/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|opengraph-image|manifest.webmanifest|seed/|media/|api/webhooks|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|mp4|webm|ico|txt|xml)$).*)",
  ],
};
