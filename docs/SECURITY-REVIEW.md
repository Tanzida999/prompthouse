# PromptHouse security review

**Date:** 2026-12-21 · **Scope:** the whole app at Milestone 9 (Next.js app, Supabase
migrations, Stripe and Resend integration, admin area) · **Method:** a line-by-line
read of every server file, route handler, server action, migration and client
component that touches data. Every finding below was reproduced, then fixed and
covered by a test (`e2e/security.spec.ts` and the DB suite).

## Summary

| # | Finding | Severity | Status |
|---|---------|----------|--------|
| 1 | No HTTP security headers: no CSP, the site could be framed (clickjacking), no HSTS | Medium | **Fixed** |
| 2 | Session cookie readable by JavaScript (Supabase default `httpOnly: false`) | Medium | **Fixed** |
| 3 | A lost chargeback kept access to the prompt or to Lifetime | Low | **Fixed** |
| 4 | Per-IP rate limits could be dodged with a spoofed `X-Forwarded-For` header | Low | **Fixed** |
| 5 | Library search typed right after "Clear filters" was lost (navigation race) | Low (bug) | **Fixed** |
| 6 | zod's eval probe was reported as a CSP violation on every page | Info | **Fixed** |

No critical or high findings. `npm audit --omit=dev` reports 0 vulnerabilities.

## Fixes

1. **Security headers** (`next.config.ts`), on every response:
   - **CSP:**
     - `default-src 'self'`.
     - Supabase only for media and uploads.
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
2. **httpOnly session cookie** (`src/lib/supabase/cookie-options.ts`). All Supabase
   calls run on the server, so the cookie no longer needs to be readable in the
   browser. It is `httpOnly`, `SameSite=Lax`, and `Secure` on https. An XSS bug could
   no longer steal a session. The unused browser Supabase client was removed.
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
- `prompt_contents` has RLS on and **no policies and no grants**. Even an admin's
  JWT can't select it.
- Text is read only through the `get_prompt_body(slug)` SECURITY DEFINER function,
  which re-checks access in the database:
  - admin, OR
  - logged in AND published AND (free OR paid purchase OR Lifetime).
- So a bug in the app can't leak it.
- Locked pages render `src/lib/fake-prompt.ts` and never the real text. Tests assert
  that the raw HTML and the RSC payload (logged out, and logged in without access)
  contain no line of the body.
- OG images, metadata, JSON-LD, the sitemap and cached catalog data use only
  public catalog columns.
- Per-user data is never inside a shared `"use cache"` scope.

**Rule 2: RLS and the service role**
- RLS is enabled on all 7 tables. Table privileges are revoked from `anon` and
  `authenticated`, then granted back per column where users may write
  (`profiles.full_name`, `marketing_consent`).
- `is_admin`, `has_lifetime` and `stripe_customer_id` are also protected by a
  trigger.
- Purchases, signups, Stripe events and rate limits are written only by the service role.
- The service-role key lives only in `src/lib/supabase/admin.ts` (`import "server-only"`)
  and is never `NEXT_PUBLIC_*`. The client bundles were checked: they contain no
  secrets.
- 40 database tests (`npm run test:db`) run the policies as anon, user, buyer and admin.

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
- Magic links are one-time, verified with `verifyOtp`, and can't be replayed (tested).
- `getClaims()` validates the JWT signature. `getSession()` is never trusted.
- Post-login redirects go through `safeNext()`, which blocks open redirects
  (`//evil`, `/\evil`, absolute URLs).
- Logout is POST-only.
- Login and free signup return the same response for new and existing emails (no
  account enumeration). Both have a honeypot and per-IP and per-email limits.
- **Admin:** the proxy returns a real 404 to non-admins, including bare 404s for
  server-action POSTs. Every page, action and the CSV export re-check `is_admin` on
  the server, and RLS enforces it again.

**XSS, injection and other checks**
- React escapes all output.
- The only `dangerouslySetInnerHTML` uses are:
  - the constant theme script;
  - JSON-LD with `<` escaped.
- Demo URLs must be http(s), and open with `rel="noopener noreferrer"`.
- The CSV export neutralises spreadsheet formulas (`=`, `+`, `-`, `@`, tab, CR).
- Uploads use server-generated paths and short-lived signed URLs. The bucket
  enforces type and size, and its files are served from the Supabase origin, not ours.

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
- [ ] Turn on 2FA for Netlify, Supabase, Stripe, Resend, GitHub and your email domain registrar.
- [ ] Stripe webhook events: `checkout.session.completed`,
      `checkout.session.async_payment_succeeded`, `charge.refunded`, `charge.dispute.closed`.
- [ ] Consider a Stripe **restricted key** (Checkout Sessions, Customers, Products and Prices: write).
- [ ] Supabase: enable backups (or PITR on paid plans), and keep the service-role key
      only in Netlify.
- [ ] Resend: verify the domain (SPF, DKIM) and add a DMARC record.
- [ ] Replace every `[PLACEHOLDER]` in `src/content/legal.ts`.
- [ ] After deploy, check the headers at securityheaders.com and run Lighthouse on the live URL.

## Test evidence

- **Playwright** (`npm run test:e2e`): 24 tests on desktop plus a mobile (Pixel 7)
  project, passing in two consecutive runs. They cover login, browse and filter,
  buying a single prompt, unlock and copy, Lifetime, free signup, admin create,
  and the security checks above.
- **Database:** `npm run test:db`, 40 RLS and function checks.
- **Lighthouse mobile** (production build, `CONTEXT=production`, localhost):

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
