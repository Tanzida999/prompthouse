# PromptHouse

Prompts that build award-level websites.

## Develop

```bash
cp .env.example .env.local   # fill in keys (later milestones)
npm install
npm run dev                  # http://localhost:3000
```

- `/styleguide` — every design token and UI component.
- `npm run build` and `npm run lint` must pass before every commit.

See `CLAUDE.md` for the project rules.

## Database (Supabase)

Migrations live in `supabase/migrations`, sample data in `supabase/seed.sql`.

```bash
npm run test:db      # runs all migrations + 40 RLS/access tests in memory (no Docker needed)
npm run db:start     # optional: full local Supabase in Docker
npm run db:reset     # re-apply migrations + seed locally
npx supabase link --project-ref <ref> && npm run db:push   # apply to your hosted project
```

Login emails are sent by the app (Resend) with Supabase-generated one-time tokens.
Without `RESEND_API_KEY` in development, the login link is printed in the terminal.

## Payments (Stripe)

- `POST /api/checkout` creates a Checkout Session (login required, same-origin only,
  refuses items you already own). Works before syncing: prompts without a
  `stripe_price_id` use inline `price_data`.
- `POST /api/webhooks/stripe` verifies the signature, records the purchase once
  (unique `stripe_session_id` + `stripe_events` log), sets Lifetime, sends the receipt,
  and removes access on a full `charge.refunded` or a lost dispute (`charge.dispute.closed`).
  Webhook events to enable: `checkout.session.completed`,
  `checkout.session.async_payment_succeeded`, `charge.refunded`, `charge.dispute.closed`.
- `/checkout/success` polls `/api/purchase-status` until the webhook has saved the purchase.

```bash
npm run stripe:sync -- --dry   # preview
npm run stripe:sync            # create missing products/prices, save ids
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

## Admin

`/admin` (prompts, sales, email list) is only for profiles with `is_admin = true`.
Everyone else — logged out or not — gets a 404. To make yourself an admin:

1. Log in on the site once (this creates your profile).
2. In the Supabase dashboard → **SQL Editor**, run:

```sql
update public.profiles
set is_admin = true
where email = lower('you@example.com');
```

Locally: `docker exec -i $(docker ps -qf name=supabase_db) psql -U postgres -c "<the SQL above>"`.
To remove access later, run the same query with `is_admin = false`.

- **Prompts:** create/edit (prompt text in a monospace editor; saving changed text
  bumps its version), media uploads to the `prompt-media` bucket (30 MB, progress bar),
  publish toggle, sales count. Changing a price clears the saved Stripe price;
  **Create Stripe price** makes a new one (needs `STRIPE_SECRET_KEY`).
- **Sales:** revenue, refunds, top sellers, recent orders.
- **Emails:** signups with marketing consent, CSV export (`/admin/emails/export`).

Every admin server action re-checks `is_admin` on the server, and RLS allows prompt
writes only for admins.

## Deploy

Step-by-step guide (Netlify, Supabase, Stripe, Resend, custom domain, launch checklist):
[`docs/DEPLOY.md`](docs/DEPLOY.md).

## Testing

Needs Docker and the local Supabase stack (`npm run db:start`) with `.env.local`
pointing at it. The suites refuse to run against a hosted database.

```bash
npm run lint
npm run test:db            # 40 RLS / database-function checks (in-memory Postgres)
npx playwright install chromium   # once per machine
npm run test:e2e           # production build + Playwright (desktop + mobile)
npx playwright test        # re-run without rebuilding
```

The e2e suite needs no real Stripe or Resend keys. `playwright.config.ts` starts
`e2e/mocks/server.ts`, a local stand-in for both:

- **Checkout:** Checkout Sessions open a fake "Mock checkout" page. **Pay** sends a
  correctly signed webhook, so the real signature check and fulfillment run.
- **Email:** emails land in a local outbox instead of being sent.

Test users are `e2e-…@example.com` and are deleted after the run.

| Spec | Covers |
|------|--------|
| `auth.spec.ts` | magic-link login, one-time links, logout, httpOnly session cookie |
| `library.spec.ts` | browse, filters, search, deep links, detail page (also on mobile) |
| `purchase.spec.ts` | locked text never in HTML, buy single → webhook → success → unlock → copy → receipt |
| `lifetime.spec.ts` | Lifetime checkout unlocks every premium prompt |
| `free.spec.ts` | free prompt for an email (consent saved, welcome link unlocks it) |
| `admin.spec.ts` | non-admins get 404; admin creates and publishes a prompt |
| `security.spec.ts` | security headers, no CSP violations, webhook signatures, lost disputes, CSRF, admin endpoints |

The security review is in [`docs/SECURITY-REVIEW.md`](docs/SECURITY-REVIEW.md).
