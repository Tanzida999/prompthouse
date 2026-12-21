import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { safeNext } from "@/lib/safe-redirect";

const LOGIN_REQUIRED = ["/account"];

export async function proxy(request: NextRequest) {
  const { response, userId, supabase } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  // Admin area: anyone who isn't an admin gets a real 404, so the route
  // doesn't appear to exist. (Pages and server actions check again.)
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const isAdmin = userId && supabase ? (await supabase.rpc("is_admin")).data === true : false;
    if (!isAdmin) {
      // Server action POSTs etc.: a bare 404, nothing is executed.
      if (request.method !== "GET" && request.method !== "HEAD") return new NextResponse(null, { status: 404 });
      const url = request.nextUrl.clone();
      url.pathname = "/_not-found-admin";
      url.search = "";
      return NextResponse.rewrite(url, { status: 404 });
    }
  }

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
    "/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|opengraph-image|manifest.webmanifest|seed/|api/webhooks|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|mp4|webm|ico|txt|xml)$).*)",
  ],
};
