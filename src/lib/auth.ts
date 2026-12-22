import "server-only";
import { cache } from "react";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { isDatabaseConfigured, query, queryOne } from "@/lib/db";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  hashSessionId,
  sessionCookieOptions,
  signSession,
  verifySession,
} from "@/lib/session-token";

export type SessionUser = { id: string; email: string };
export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  is_admin: boolean;
  has_lifetime: boolean;
  marketing_consent: boolean;
  created_at: string;
};

/**
 * Data Access Layer: the current user, or null. The cookie signature is
 * checked first, then the session row in the database (so logout and
 * expiry take effect immediately). Reads cookies → render inside <Suspense>.
 */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  // Session checks read the clock: mark this as request-time work.
  await io();
  const payload = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!payload || !isDatabaseConfigured()) return null;
  try {
    return await queryOne<SessionUser>(
      `select p.id, p.email
         from sessions s join profiles p on p.id = s.user_id
        where s.id_hash = $1 and s.user_id = $2 and s.expires_at > now()`,
      [await hashSessionId(payload.s), payload.u],
    );
  } catch (err) {
    console.error("[auth] session lookup failed", (err as Error).message);
    return null;
  }
});

export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getUser();
  if (!user) return null;
  return queryOne<Profile>(
    "select id, email, full_name, is_admin, has_lifetime, marketing_consent, created_at from profiles where id = $1",
    [user.id],
  );
});

/** Redirects to /login (then back to `next`) when logged out. */
export async function requireUser(next: string) {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** Admin gate: everyone who isn't an admin gets a 404 (the route "doesn't exist"). */
export async function requireAdmin() {
  const profile = await getProfile();
  if (!profile?.is_admin) notFound();
  return profile;
}

/** For server actions and route handlers: the admin profile, or null (never throws). */
export async function getAdmin() {
  const profile = await getProfile();
  return profile?.is_admin ? profile : null;
}

/** Creates a session row and returns the signed cookie value. */
export async function createSession(user: { id: string }) {
  const sessionId = randomBytes(32).toString("base64url");
  const expires = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  await query("insert into sessions (id_hash, user_id, expires_at) values ($1, $2, to_timestamp($3))", [
    await hashSessionId(sessionId),
    user.id,
    expires,
  ]);
  const token = await signSession({ s: sessionId, u: user.id, e: expires });
  return { name: SESSION_COOKIE, value: token, options: sessionCookieOptions() };
}

/** Deletes the session behind a cookie value (logout). */
export async function destroySession(token: string | undefined) {
  const payload = await verifySession(token);
  if (payload && isDatabaseConfigured()) {
    await query("delete from sessions where id_hash = $1", [await hashSessionId(payload.s)]);
  }
}
