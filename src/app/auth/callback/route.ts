import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-redirect";

const schema = z.object({
  token_hash: z.string().min(10).max(512).optional(),
  type: z.enum(["magiclink", "signup", "email", "invite"]).optional(),
  code: z.string().min(10).max(512).optional(),
  next: z.string().max(512).optional(),
});

/**
 * Magic-link landing. Supports our hashed-token links (from sendLoginLink)
 * and PKCE `code` links (if Supabase's own emails are ever used).
 * On success the session cookie is set and the user goes back to `next`.
 */
export async function GET(request: NextRequest) {
  const parsed = schema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  const fail = NextResponse.redirect(new URL("/login?error=link", request.url));
  if (!parsed.success) return fail;

  const { token_hash, type, code } = parsed.data;
  if (!isSupabaseConfigured() || !((token_hash && type) || code)) return fail;
  const next = safeNext(parsed.data.next);
  const supabase = await createClient();

  let ok = false;
  if (token_hash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash, type });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }
  if (!ok) return fail;

  const res = NextResponse.redirect(new URL(next, request.url));
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
