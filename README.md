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
  and removes access on a full `charge.refunded`.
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
