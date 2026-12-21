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
