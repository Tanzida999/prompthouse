/**
 * Signed session cookie (HMAC-SHA256 with SESSION_SECRET), using Web Crypto
 * so it works both in the request proxy and in server code. No database
 * access here: the proxy uses it as a cheap first gate, and server code
 * (lib/auth.ts) re-checks the session row in the database on every request.
 *
 * Cookie value: base64url(JSON payload) + "." + base64url(signature).
 * The payload holds a random session id (only its hash is stored in the
 * database), the user id and the expiry.
 */
export const SESSION_COOKIE = "ph_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export type SessionPayload = {
  /** random session id (base64url, 32 bytes) */
  s: string;
  /** user id */
  u: string;
  /** expiry, seconds since epoch */
  e: number;
};

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4);
  const binary = atob(base64);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

let keyPromise: Promise<CryptoKey> | null = null;
function signingKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) return null;
  keyPromise ??= crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
  return keyPromise;
}

export const isSessionConfigured = () => signingKey() !== null;

export async function signSession(payload: SessionPayload) {
  const key = signingKey();
  if (!key) throw new Error("SESSION_SECRET is not set (32+ characters).");
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", await key, encoder.encode(body)));
  return `${body}.${toBase64Url(signature)}`;
}

/** The payload if the signature is valid and the session hasn't expired; otherwise null. */
export async function verifySession(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token || token.length > 1024) return null;
  const key = signingKey();
  if (!key) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  try {
    // crypto.subtle.verify compares in constant time.
    const valid = await crypto.subtle.verify("HMAC", await key, fromBase64Url(signature), encoder.encode(body));
    if (!valid) return null;
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(body))) as SessionPayload;
    if (typeof payload.s !== "string" || typeof payload.u !== "string" || typeof payload.e !== "number") return null;
    if (payload.e * 1000 <= Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

/** Cookie attributes: httpOnly (no JS access), Lax, Secure on https. */
export function sessionCookieOptions(maxAge = SESSION_MAX_AGE) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https://"),
    path: "/",
    maxAge,
  };
}

/** SHA-256 (base64url) of a session id: the form stored in the database. */
export async function hashSessionId(sessionId: string) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(sessionId)));
  return toBase64Url(digest);
}
