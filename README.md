# PromptHouse

Prompts that build award-level websites.

## Develop

```bash
cp .env.example .env.local   # set DATABASE_URL and SESSION_SECRET at least
npm install
npm run db:start             # local Postgres in Docker (port 54329)
npm run db:migrate           # apply db/migrations (schema + 6 sample prompts)
npm run dev                  # http://localhost:3000
```

- `/styleguide` — every design token and UI component.
- `npm run build` and `npm run lint` must pass before every commit.

See `CLAUDE.md` for the project rules.

## Database (Postgres on Neon)

Production uses a free [Neon](https://neon.tech) Postgres database, connected through
the `DATABASE_URL` secret. Migrations live in `db/migrations`: schema first, then the
6 sample prompts as a data migration.

- **Production deploys apply pending migrations before building** (the build command
  in `netlify.toml` runs `scripts/db-migrate.ts --deploy`). A failed migration fails
  the deploy, and the live site stays as it was.
- **Deploy previews skip migrations.** They read the production database, so a preview
  that needs a new migration only works after it reaches production.
- **Never edit a migration that has been applied.** It is checksummed and the build
  fails. Add a new one instead.

```bash
npm run test:db      # all migrations + 33 access/constraint checks in memory (no Docker needed)
npm run db:start     # local Postgres in Docker
npm run db:migrate   # apply pending migrations locally
npm run db:reset     # wipe the local database and re-apply everything
```

Only server code talks to the database (`src/lib/db.ts`, `import "server-only"`).
Every access decision is made on the server, and prompt text is read only through
the `get_prompt_body(slug, user_id)` database function, which checks access itself.

### Login

Passwordless magic links, built in (`src/lib/magic-link.ts`, `src/lib/auth.ts`):

- A link holds a random one-time token. Only its SHA-256 hash is stored. It
  expires after 1 hour and works once.
- Using it creates the profile (first login) and a session row, and sets the
  `ph_session` cookie: signed with `SESSION_SECRET`, httpOnly, SameSite=Lax,
  Secure on https, 30 days.
- Every request checks the cookie signature **and** the session row, so logout ends
  the session everywhere at once.

Without `RESEND_API_KEY` in development, the login link is printed in the terminal.

### Media

Admin uploads go to **Netlify Blobs** (store `prompt-media`; locally `./.media`).
Files are uploaded in 4 MiB chunks (Netlify caps request bodies at about 6 MB), up
to 30 MB, and served from `/media/…` with byte ranges for video.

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
2. Run this SQL against the database (Neon console → your project → **SQL Editor**):

```sql
update profiles
set is_admin = true
where email = lower('you@example.com');
```

Locally: `docker exec -i prompthouse-db psql -U postgres -d prompthouse -c "<the SQL above>"`.
To remove access later, run the same query with `is_admin = false`. It takes effect
on the next request (admin status is never stored in the cookie).

- **Prompts:** create/edit (prompt text in a monospace editor; saving changed text
  bumps its version), media uploads to Netlify Blobs (30 MB, progress bar),
  publish toggle, sales count. Changing a price clears the saved Stripe price;
  **Create Stripe price** makes a new one (needs `STRIPE_SECRET_KEY`).
- **Sales:** revenue, refunds, top sellers, recent orders.
- **Emails:** signups with marketing consent, CSV export (`/admin/emails/export`).

Every admin page, server action and route re-checks `is_admin` in the database.

## Deploy

Step-by-step guide (Netlify, Neon, Stripe, Resend, custom domain, launch checklist):
[`docs/DEPLOY.md`](docs/DEPLOY.md).

## Testing

Needs Docker and the local database (`npm run db:start && npm run db:migrate`) with
`.env.local` pointing at it. The suites refuse to run against a hosted database.

```bash
npm run lint
npm run test:db            # 33 database access/constraint checks (in-memory Postgres)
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
| `auth.spec.ts` | magic-link login, one-time and expiring links, signed httpOnly cookie, logout ends copied sessions, live admin check |
| `library.spec.ts` | browse, filters, search, deep links, detail page (also on mobile) |
| `purchase.spec.ts` | locked text never in HTML, buy single → webhook → success → unlock → copy → receipt |
| `lifetime.spec.ts` | Lifetime checkout unlocks every premium prompt |
| `free.spec.ts` | free prompt for an email (consent saved, welcome link unlocks it) |
| `admin.spec.ts` | non-admins get 404; admin creates and publishes a prompt; chunked 9 MB upload served with byte ranges |
| `security.spec.ts` | security headers, no CSP violations, webhook signatures, lost disputes, CSRF, admin endpoints |

The security review is in [`docs/SECURITY-REVIEW.md`](docs/SECURITY-REVIEW.md).
