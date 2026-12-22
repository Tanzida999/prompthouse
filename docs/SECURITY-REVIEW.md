# PromptHouse security review

**Date:** 2026-12-21, updated 2026-12-22 for the move from Supabase to Netlify
Database · **Scope:** the whole app (Next.js app, database migrations, login, Stripe
and Resend integration, uploads, admin area) · **Method:** a line-by-line read of
every server file, route handler, server action, migration and client component that
touches data. Every finding below was reproduced, then fixed and covered by a test
(`e2e/security.spec.ts`, `e2e/auth.spec.ts` and the DB suite).

## 2026-12-22: backend change

Supabase was replaced by **Postgres on Neon** (connected over TLS with the `pg`
driver), **our own magic-link login** and **Netlify Blobs** for uploads. As decided, rule 2 moved from "Row Level Security
on every table" to **"only server code reaches the database"**:

- The browser never talks to the database. The connection string is server-only
  (`src/lib/db.ts` with `import "server-only"`, and `src/lib/db-pool.ts` for the proxy).
  There is no public API key to misuse, so there is no RLS layer to bypass either.
- Every query is parameterized. Per-user queries (account, purchase status, prompt
  access) always filter by the id of the logged-in user from the verified session.
- Prompt text keeps a database-level guard: app code reads it only through
  `get_prompt_body(slug, user_id)`, which repeats the access check in SQL.
- **Trade-off:** with RLS, a forgotten `where user_id = …` in app code was caught by
  the database. Now it is caught by review and tests. The e2e suite checks that locked
  text never appears for other users, and `npm run test:db` covers the SQL functions.

**New login code** (replaces Supabase Auth):
- 256-bit random one-time tokens. Only a SHA-256 hash is stored. They expire after
  1 hour and are used up atomically (`update … where used_at is null … returning`), so
  a link works exactly once (tested, also when it's expired).
- The account is created only when a link is used, so an unused link creates nothing.
- **Session cookie** `ph_session`:
  - an HMAC-SHA256-signed id with `SESSION_SECRET` (constant-time verify);
  - httpOnly, SameSite=Lax, Secure on https, 30 days.
- Every request checks the signature **and** the session row in the database, so
  logout ends copied sessions immediately (tested).
- Admin status is never stored in the cookie. The proxy and every admin page, action
  and route check `is_admin` in the database on each request (tested: promoting or
  demoting a user takes effect at once).

**Uploads** (replaces Supabase Storage):
- Admin-only, same-origin.
- Server-generated keys, a type allowlist (jpeg, png, webp, avif, mp4, webm; no SVG
  or HTML), 30 MB maximum.
- Uploaded in 4 MiB chunks, and each chunk's size is checked against the manifest.
- A file is served only after every chunk has arrived.
- Served from `/media/…` with its stored content type, `nosniff`, a sandboxing CSP
  and immutable caching. The CSP no longer allows any third-party origin.

## Summary

| # | Finding | Severity | Status |
|---|---------|----------|--------|
| 1 | No HTTP security headers: no CSP, the site could be framed (clickjacking), no HSTS | Medium | **Fixed** |
| 2 | Session cookie readable by JavaScript (Supabase default `httpOnly: false`) | Medium | **Fixed** (now our own httpOnly cookie) |
| 3 | A lost chargeback kept access to the prompt or to Lifetime | Low | **Fixed** |
| 4 | Per-IP rate limits could be dodged with a spoofed `X-Forwarded-For` header | Low | **Fixed** |
| 5 | Library search typed right after "Clear filters" was lost (navigation race) | Low (bug) | **Fixed** |
| 6 | zod's eval probe was reported as a CSP violation on every page | Info | **Fixed** |

No critical or high findings. `npm audit --omit=dev` reports 0 vulnerabilities.

## Fixes

1. **Security headers** (`next.config.ts`), on every response:
   - **CSP:**
     - `default-src 'self'`.
     - no third-party origins (uploads are served from our own `/media`).
     - `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`.
     - `upgrade-insecure-requests` on https.
   - **Other headers:**
     - `X-Frame-Options: DENY`
     - `X-Content-Type-Options: nosniff`
     - `Referrer-Policy: strict-origin-when-cross-origin`
     - a restrictive `Permissions-Policy`
     - `Cross-Origin-Opener-Policy: same-origin`
     - HSTS (2 years) when the site URL is https.
   - `X-Powered-By` stays off.
2. **httpOnly session cookie** (now `src/lib/session-token.ts`). It is `httpOnly`,
   `SameSite=Lax`, and `Secure` on https. An XSS bug could not steal a session.
3. **Chargebacks:** the webhook now handles `charge.dispute.closed`. When a
   dispute is **lost**, the purchase is marked refunded and Lifetime is recomputed.
   This is the same path as a full refund. Open or won disputes keep access.
   **Add this event to your Stripe webhook endpoint** (see README).
4. **Client IP** (`src/lib/request.ts`): on Netlify only the edge-set
   `x-nf-client-connection-ip` is trusted. Anyone can send their own `X-Forwarded-For`.
5. **Library filters** now write the URL with the History API. Next.js syncs it with no
   server round trip. URL changes the component made itself are no longer mistaken for
   Back/Forward.
6. **zod** runs `jitless` in modules shared with the browser (`src/lib/zod.ts`).

## Verified controls (no change needed)

**Rule 1: prompt text never reaches the browser without access**
- Only server code can reach the database at all.
- For visitors, text is read only through `get_prompt_body(slug, user_id)`. The
  `user_id` comes from the verified session, and the function re-checks access in SQL:
  - admin, OR
  - published AND (free OR paid purchase OR Lifetime).
- So a bug in the page code can't leak it. The admin editor reads it directly, behind
  the admin check.
- Locked pages render `src/lib/fake-prompt.ts` and never the real text. Tests assert
  that the raw HTML and the RSC payload (logged out, and logged in without access)
  contain no line of the body.
- OG images, metadata, JSON-LD, the sitemap and cached catalog data use only
  public catalog columns.
- Per-user data is never inside a shared `"use cache"` scope.

**Rule 2: only server code reaches the database**
- `DATABASE_URL` and `SESSION_SECRET` are read only on the server, and are never
  `NEXT_PUBLIC_*`.
- The client bundles were checked: they contain no secrets, no connection string and
  no database code.
- Users can change only their own marketing preference. `is_admin`, `has_lifetime`
  and purchases are written only by the webhook, or by an admin directly in the database.
- 33 database tests (`npm run test:db`) cover:
  - prompt access for unknown, free, buyer, Lifetime and admin users;
  - versioning;
  - rate limits;
  - refunds;
  - purchase constraints;
  - profile and session rules.

**Rule 3: input validation and Stripe**
- **zod everywhere:** every route handler, server action, search param and
  checkout metadata is validated with zod.
- **Webhook signature:** the webhook verifies the signature against the **raw
  body**. Missing or forged signatures get 400 (tested).
- **Idempotency:**
  - an event log (`stripe_events`);
  - a unique `stripe_session_id`;
  - partial unique indexes: one active purchase per prompt and one active Lifetime;
  - every handler is idempotent on its own, so concurrent duplicate deliveries are
    safe too;
  - a receipt is sent only when a row was actually inserted.
- **Checkout:**
  - login required, same-origin only (CSRF), rate-limited;
  - refuses free prompts, unpublished prompts and items already owned;
  - the price always comes from the server, never from the client.
- **Fulfillment** trusts only metadata that the server put on the session. Stripe
  signs the event, so it can't be forged.

**Auth and access**
- Magic links are one-time and expiring. A used or expired link can't be replayed
  (tested).
- A session needs a valid signature **and** a live session row. A tampered cookie is
  ignored (tested).
- Post-login redirects go through `safeNext()`, which blocks open redirects
  (`//evil`, `/\evil`, absolute URLs).
- Logout is POST-only.
- Login and free signup return the same response for new and existing emails (no
  account enumeration). Both have a honeypot and per-IP and per-email limits.
- **Admin:** the proxy returns a real 404 to non-admins, including bare 404s for
  server-action POSTs. Every page, action, the CSV export and the upload route re-check
  `is_admin` in the database.

**XSS, injection and other checks**
- React escapes all output.
- The only `dangerouslySetInnerHTML` uses are:
  - the constant theme script;
  - JSON-LD with `<` escaped.
- Demo URLs must be http(s), and open with `rel="noopener noreferrer"`.
- The CSV export neutralises spreadsheet formulas (`=`, `+`, `-`, `@`, tab, CR).
- Uploads use server-generated keys, a type and size allowlist, and are served with
  `nosniff` and a sandboxing CSP (see the backend change above).

## Accepted risks and notes

- **CSP allows inline scripts.** A per-request nonce would force every page to
  render dynamically and lose the static shells (speed). This is mitigated by React
  escaping, no user HTML, and the httpOnly cookie.
- **Login CSRF via a magic link** (someone sends you their own login link): this is
  inherent to passwordless email login. Impact is low, because the attacker would
  only log you into *their* account.
- **Buyers can copy and share purchased text.** That's a licensing issue, covered by
  the Terms, not a technical control.
- **Admins see prompt text** by design.

## Before launch (checklist)

- [ ] Use **live** keys only in Netlify env vars (Production scope). Never commit them.
- [ ] Turn on 2FA for Netlify, Stripe, Resend, GitHub and your email domain registrar.
- [ ] Stripe webhook events: `checkout.session.completed`,
      `checkout.session.async_payment_succeeded`, `charge.refunded`, `charge.dispute.closed`.
- [ ] Consider a Stripe **restricted key** (Checkout Sessions, Customers, Products and Prices: write).
- [ ] Set a strong `SESSION_SECRET` (`openssl rand -base64 32`), marked secret in Netlify.
      Changing it logs everyone out.
- [ ] Neon: turn on 2FA, and check the restore window on your plan (Backup & Restore).
      Deploy previews read the production database: limit who can open previews.
- [ ] Migrations run only in production builds, under a lock, each in a transaction,
      and applied ones are checksummed (`scripts/db-migrate.ts`).
- [ ] Resend: verify the domain (SPF, DKIM) and add a DMARC record.
- [ ] Replace every `[PLACEHOLDER]` in `src/content/legal.ts`.
- [ ] After deploy, check the headers at securityheaders.com and run Lighthouse on the live URL.

## Test evidence

- **Playwright** (`npm run test:e2e`): 27 tests on desktop plus a mobile (Pixel 7)
  project, passing after the backend change. They cover login, browse and filter,
  buying a single prompt, unlock and copy, Lifetime, free signup, admin create,
  chunked uploads, and the security checks above.
- **Database:** `npm run test:db`, 33 access and constraint checks.
- **Lighthouse mobile** (production build, `CONTEXT=production`, localhost, measured
  before the backend change, which doesn't touch the page markup):

| Page | Perf | A11y | Best practices | SEO |
|------|-----:|-----:|-----:|----:|
| `/` | 93 | 100 | 100 | 100 |
| `/library` | 98 | 100 | 100 | 100 |
| `/library/monolith-studio` | 100 | 100 | 100 | 100 |
| `/pricing` | 100 | 100 | 100 | 100 |
| `/free` | 99 | 100 | 100 | 100 |
| `/faq` | 98 | 100 | 100 | 100 |
| `/tokushoho` | 100 | 100 | 100 | 100 |
| `/terms` | 100 | 100 | 100 | 100 |

`/login` and `/account` score 66 for SEO on purpose: they are noindex and blocked in
robots. Localhost scores are better than real-network scores, so re-check on the
live URL after deploy (Milestone 10).
