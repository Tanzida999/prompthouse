# Deploying PromptHouse (Netlify + Supabase + Stripe + Resend)

Plan on about an hour the first time. Do the steps in order: each one produces
values the next one needs. Every **secret** goes straight into the service's
dashboard or Netlify's environment settings. Never paste one into chat, a
commit or a file other than your own `.env.local`.

| Thing | Where it lives |
|-------|----------------|
| Code | GitHub `tanzida999/prompthouse` (branch `main`) |
| Website | Netlify project **prompthouse-vbji** → https://prompthouse-vbji.netlify.app |
| Database, login, file storage | Supabase project **PromptHouse** |
| Payments | Stripe (test mode first, then live) |
| Email (login links, receipts) | Resend |

---

## 1. Supabase (database + login)

### 1.1 Create the project

1. https://supabase.com/dashboard → **New project** in your organization.
   - **Name:** `PromptHouse`.
   - **Region:** **East US (Ohio) `us-east-2`**. Netlify runs the site's server code
     there by default, and keeping the database next to it makes every page faster.
   - **Database password:** generate one and store it in your password manager.
2. Wait until the project shows **Healthy**.

> **Free plan limit:** each person can own 2 active free projects. If you already
> have 2, pause one (Project → Settings → General → Pause project) or upgrade the
> organization to Pro.
>
> **Free projects pause after about a week without traffic,** which would take the
> store offline. For a real store, the Pro plan (about $25/month) avoids this and
> adds daily backups.

### 1.2 Create the tables and the 6 example prompts

Easiest: tell Claude the project name. Claude applies the 4 migrations and the seed
with the Supabase connector. Or do it yourself from this repo:

```bash
npx supabase login
```

```bash
npx supabase link --project-ref <your-project-ref>
```

```bash
npm run db:push
```

Then open **SQL Editor**, paste the contents of `supabase/seed.sql`, and click **Run**.
This adds the 6 example prompts. Skip it if you'll add your own prompts in `/admin`.

Check: **Table Editor** shows `profiles`, `prompts`, `prompt_contents`, `purchases`,
`email_signups`, `stripe_events` and `rate_limits`, each marked **RLS enabled**.
**Storage** shows the `prompt-media` bucket.

### 1.3 Login settings

**Authentication → URL Configuration:**

- **Site URL:** `https://prompthouse-vbji.netlify.app` (your own domain later; see step 5)
- **Redirect URLs** (add all three):
  - `https://prompthouse-vbji.netlify.app/auth/callback`
  - `https://*--prompthouse-vbji.netlify.app/auth/callback` (deploy previews)
  - `http://localhost:3000/auth/callback` (local development)

**Authentication → Sign In / Providers → Email:**

- Keep **Email** enabled and **Confirm email** on.

PromptHouse sends its own branded login emails through Resend, so Supabase's
built-in email sender isn't used. You don't need to configure SMTP.

### 1.4 Copy the keys (for step 4)

**Project Settings → API Keys:**

| Netlify variable | Supabase value |
|------------------|----------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL (`https://<ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `anon` key (or the `sb_publishable_…` key) |
| `SUPABASE_SERVICE_ROLE_KEY` | `service_role` key (or the `sb_secret_…` key). **Secret: full database access** |

---

## 2. Resend (emails)

1. https://resend.com → **Domains → Add domain**. Use a subdomain you own, for example
   `mail.yourdomain.com`.
2. Add the DNS records Resend shows (SPF and DKIM, plus the MX record for bounces) at
   your domain's DNS provider.
3. Also add a DMARC record (a TXT record on `_dmarc.yourdomain.com`):
   `v=DMARC1; p=none; rua=mailto:you@yourdomain.com`
4. Click **Verify**. It usually takes minutes; it can take up to a day.
5. **API Keys → Create API key**:
   - **Permission:** Sending access
   - **Domain:** your domain
   - This key is `RESEND_API_KEY`. **Secret.**
6. `EMAIL_FROM` = `PromptHouse <hello@mail.yourdomain.com>` (any address on the
   verified domain).

> **No domain yet?** Use `EMAIL_FROM=PromptHouse <onboarding@resend.dev>`. Resend
> then delivers **only to your own Resend account email**. That's enough to test
> logging in yourself, but not for customers.

---

## 3. Stripe (payments)

Start in **test mode** (the toggle at the top of the Stripe dashboard).

1. **Developers → API keys:** copy the **Secret key** (`sk_test_…`). This is
   `STRIPE_SECRET_KEY`. **Secret.**
2. **Developers → Webhooks → Add endpoint:**
   - **Endpoint URL:** `https://prompthouse-vbji.netlify.app/api/webhooks/stripe`
   - **Events:**
     - `checkout.session.completed`
     - `checkout.session.async_payment_succeeded`
     - `charge.refunded`
     - `charge.dispute.closed`
   - After saving, reveal the **Signing secret** (`whsec_…`). This is
     `STRIPE_WEBHOOK_SECRET`. **Secret.**
3. **Optional:** Stripe products and prices. Checkout works without them, because
   PromptHouse sends the price with each checkout. If you want named products in
   Stripe:
   1. Point `.env.local` at the hosted Supabase project and add your `sk_test_` key.
   2. Run `npm run stripe:sync`.
   3. Copy the printed Lifetime price ID into `STRIPE_LIFETIME_PRICE_ID`.
4. **Settings → Branding:** add the logo and burgundy accent (`#9b2741`), so Checkout
   matches the site.

### Going live (after the test purchase in step 6 works)

1. Activate your Stripe account (business details, bank account).
2. Switch the dashboard to **live mode** and repeat steps 1 and 2. A live webhook
   endpoint has its **own** signing secret.
3. In Netlify, set the **Production** values of `STRIPE_SECRET_KEY` and
   `STRIPE_WEBHOOK_SECRET` to the live ones. Keep the test values for
   **Deploy previews**.
4. Redeploy.
5. Recommended: use a **restricted key** instead of the full secret key. It needs
   write access to Checkout Sessions, Customers, Products and Prices.

---

## 4. Netlify (the website)

The project **prompthouse-vbji** already exists in your team "Thunder" (the name
`prompthouse` was taken on netlify.app). You can rename it under **Project
configuration → General → Project details → Change project name**, or skip that
and add your own domain in step 5.

### 4.1 Connect the GitHub repo (auto-deploys every push to `main`)

1. https://app.netlify.com/projects/prompthouse-vbji
2. **Project configuration → Build & deploy → Continuous deployment → Link repository**
3. Choose GitHub, authorize Netlify, and pick `tanzida999/prompthouse`, branch `main`.
4. Build settings come from `netlify.toml` (`npm run build`, publish `.next`, Node 22).
   Leave the form's defaults alone.

### 4.2 Environment variables

**Project configuration → Environment variables → Add a variable.** Use **All scopes**
for every variable. Netlify injects values at build time, so **every change needs a
redeploy**.

| Key | Value | Contexts | Secret? |
|-----|-------|----------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | step 1.4 | All | No (public) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | step 1.4 | All | No (public) |
| `SUPABASE_SERVICE_ROLE_KEY` | step 1.4 | All | **Yes** |
| `RESEND_API_KEY` | step 2 | All | **Yes** |
| `EMAIL_FROM` | step 2 | All | No |
| `STRIPE_SECRET_KEY` | step 3: test key; live key for Production when going live | per context | **Yes** |
| `STRIPE_WEBHOOK_SECRET` | step 3 (test/live, matching the key above) | per context | **Yes** |
| `STRIPE_LIFETIME_PRICE_ID` | optional, step 3.3 | per context | No |
| `NEXT_PUBLIC_SITE_URL` | only once you add a custom domain: `https://yourdomain.com` | **Production** only | No |

Notes:
- **Don't mark the `NEXT_PUBLIC_` values as secret.** They're meant to be public and
  are built into the page code. Netlify's secret scanning would then fail the build.
- **`NEXT_PUBLIC_SITE_URL` is optional on the netlify.app address.** Without it, the
  site uses Netlify's own URL for each deploy, so login links on a deploy preview point
  at that preview.
- **Never set `STRIPE_API_BASE` or `RESEND_BASE_URL`.** They exist only for the
  automated tests.

### 4.3 Deploy

**Deploys → Trigger deploy → Clear cache and deploy project.** The first build takes
about 2–4 minutes. When it says **Published**, open https://prompthouse-vbji.netlify.app.

**Deploy previews** (pull requests and other branches) are built automatically. Their
`robots.txt` blocks search engines. Only production is indexable.

Optional: set `NETLIFY_NEXT_SKEW_PROTECTION=true`. Visitors with an open tab then keep
talking to the version they loaded when you deploy mid-visit.

---

## 5. Custom domain (optional)

1. Netlify → **Domain management → Add a domain** → enter `yourdomain.com`.
2. Point your DNS at Netlify, either:
   - **Netlify DNS:** switch your registrar's nameservers to the four Netlify shows.
     Easiest, and handles both `www` and the bare domain.
   - **Your own DNS provider:**
     - Bare domain: an `ALIAS`/`ANAME` record to `prompthouse-vbji.netlify.app`, or
       the `A` record IP Netlify shows.
     - `www`: a `CNAME` to `prompthouse-vbji.netlify.app`.
3. Netlify issues the HTTPS certificate automatically (Let's Encrypt), usually within
   minutes. Set your preferred version (`www` or bare) as **Primary domain**; the other
   redirects to it.
4. Then update everything that knows the URL:
   - Netlify: `NEXT_PUBLIC_SITE_URL=https://yourdomain.com` (Production).
   - Supabase: Site URL and redirect URLs (step 1.3) → the new domain.
   - Stripe: edit the webhook endpoint URL (step 3.2) → the new domain.
   - Redeploy.

> The site sends HSTS with `includeSubDomains` on https. Once the domain is live,
> browsers will insist on https for all its subdomains for 2 years. Make sure any
> other subdomains you use support https.

---

## 6. Launch checklist (do it on the live URL)

1. Pages load: `/`, `/library`, a prompt page, `/pricing`, `/free`, `/faq` and the
   legal pages.
2. `/robots.txt` allows crawling and `/sitemap.xml` lists the prompts (production only).
3. **Login:** `/login` → the email arrives → the link logs you in → `/account`.
4. **Make yourself admin:** in Supabase **SQL Editor**, run
   ```sql
   update public.profiles set is_admin = true where email = lower('you@example.com');
   ```
   Then `/admin` works for you, and everyone else gets a 404.
5. **Free prompt:** `/free` with another address → the email → the prompt is unlocked.
6. **Test purchase** (test mode):
   - Buy a prompt with card `4242 4242 4242 4242`, any future date, any CVC.
   - The success page confirms and the prompt unlocks. The receipt email arrives.
   - Stripe → Webhooks shows a **200** response.
7. **Refund test:** refund that payment in Stripe → the prompt locks again.
8. Replace every `[PLACEHOLDER]` in `src/content/legal.ts` (特定商取引法 page too) and
   push.
9. Security: https://securityheaders.com → expect an **A**. Lighthouse (mobile) on
   the live URL → expect 85+.
10. Google Search Console → add the domain → submit `https://yourdomain.com/sitemap.xml`.
11. Go live with Stripe (step 3, "Going live"), then repeat the purchase test with a
    real card and refund it.
12. Turn on 2FA for Netlify, Supabase, Stripe, Resend, GitHub and your domain registrar.

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Login link opens `localhost` or the wrong site | `NEXT_PUBLIC_SITE_URL` is wrong for that context. Fix it, then **redeploy** |
| "Login isn't configured yet" | The Supabase variables are missing. Add them, then redeploy |
| "We couldn't send the email" | Check `RESEND_API_KEY` and `EMAIL_FROM` (must be on the verified domain) and Resend → Logs |
| "Payments aren't configured yet" | `STRIPE_SECRET_KEY` is missing for this context |
| Paid, but the prompt stays locked | Stripe → Webhooks → the endpoint → failed deliveries. A 400 means the signing secret doesn't match the key's mode (test vs live) |
| Library is empty | The seed wasn't run (step 1.2) or no prompt is published (`/admin`) |
| Uploaded images don't show | `NEXT_PUBLIC_SUPABASE_URL` must be set **before** the build. Redeploy after setting it |
| Any 500 error | Netlify → **Logs → Functions** shows the server error |
| A setting changed but nothing happened | Netlify only applies variables at build time. **Trigger deploy** |
