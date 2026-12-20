import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { safeNext } from "@/lib/safe-redirect";

const LOGIN_REQUIRED = ["/account"];

export async function proxy(request: NextRequest) {
  const { response, userId } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  if (!userId && LOGIN_REQUIRED.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }

  // Already logged in: skip the login page.
  if (userId && pathname === "/login") {
    const url = new URL(safeNext(request.nextUrl.searchParams.get("next")), request.url);
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }

  return response;
}

export const config = {
  matcher: [
    // Everything except static assets, images and the Stripe webhook (raw body, no session).
    "/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|seed/|api/webhooks|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|mp4|webm|ico|txt|xml)$).*)",
  ],
};
