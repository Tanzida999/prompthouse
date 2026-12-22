# Deploying PromptHouse (Netlify + Neon + Stripe + Resend)

Plan on about an hour the first time. Do the steps in order: each one produces
values the next one needs. Every **secret** goes straight into the service's
dashboard or Netlify's environment settings. Never paste one into chat, a
commit or a file other than your own `.env.local`.

| Thing | Where it lives |
|-------|----------------|
| Code | GitHub `tanzida999/prompthouse` (branch `main`) |
| Website | Netlify project **prompthouseai** → https://prompthouseai.netlify.app |
| Database | Neon (Postgres, free plan), tables created by the first production deploy |
| Uploaded media | Netlify Blobs (store `prompt-media`), created automatically |
| Login | Built into the app: magic links by email, sessions in the database |
| Payments | Stripe (test mode first, then live) |
| Email (login links, receipts) | Resend |

---

## 1. Database (Neon, free)

PromptHouse keeps its data in Postgres on **Neon**. The free plan is enough to start.
Netlify's own database isn't included in the team's current plan.

1. Sign up at https://neon.tech (GitHub login works) → **Create project**:
   - **Name:** `prompthouse`
   - **Postgres version:** the default (17)
   - **Region:** **AWS US East 2 (Ohio)**. Netlify runs the site's server code there,
     and keeping the database next to it makes every page faster.
2. On the project dashboard, click **Connect**:
   - Turn **Connection pooling** **on**. The host name then contains `-pooler`.
   - Copy the connection string:
     `postgresql://…@ep-…-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require…`
   - This is `DATABASE_URL`. **Secret: full database access.** Put it only in Netlify
     (step 4), never in chat or a commit.
3. That's all. The first production deploy creates the tables and the 6 example
   prompts. Every later production deploy applies new migrations, before the site is
   built. If one fails, the deploy fails and the live site stays as it was.

> **Free plan notes:** the database sleeps after about 5 minutes without traffic.
> The first page after a quiet period takes a second longer. That's normal. Neon's
> free plan includes point-in-time restore for the last few hours (Neon → **Backup &
> Restore**). For a busy store, a paid plan gives more compute and a longer restore
> window.
>
> **Deploy previews** read the same production database (read-only in practice),
> but never run migrations. Don't share preview links publicly: they show the same
> data as the live site.

**Session secret** (for step 4): login cookies are signed with `SESSION_SECRET`. Make
one random value of 32 or more characters, for example in a terminal:

```bash
openssl rand -base64 32
```

or with a password manager's generator (40+ characters, letters and digits). Keep it
only in Netlify. Changing it later logs everyone out.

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
   - **Endpoint URL:** `https://prompthouseai.netlify.app/api/webhooks/stripe`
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
   1. In `.env.local`, set `DATABASE_URL` to the Neon connection string (step 1) and
      add your `sk_test_` key.
   2. Run `npm run stripe:sync`. Then put `DATABASE_URL` back to your local database.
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

The project **prompthouseai** already exists in your team "Thunder" (the name
`prompthouse` was taken on netlify.app). You can rename it under **Project
configuration → General → Project details → Change project name**, or skip that
and add your own domain in step 5.

### 4.1 Connect the GitHub repo (auto-deploys every push to `main`)

1. https://app.netlify.com/projects/prompthouseai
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
| `DATABASE_URL` | step 1 (Neon pooled connection string) | All | **Yes** |
| `SESSION_SECRET` | step 1 (random, 32+ characters) | All | **Yes** |
| `RESEND_API_KEY` | step 2 | All | **Yes** |
| `EMAIL_FROM` | step 2 | All | No |
| `STRIPE_SECRET_KEY` | step 3: test key; live key for Production when going live | per context | **Yes** |
| `STRIPE_WEBHOOK_SECRET` | step 3 (test/live, matching the key above) | per context | **Yes** |
| `STRIPE_LIFETIME_PRICE_ID` | optional, step 3.3 | per context | No |
| `NEXT_PUBLIC_SITE_URL` | only once you add a custom domain: `https://yourdomain.com` | **Production** only | No |

Notes:
- **Don't mark `NEXT_PUBLIC_SITE_URL` as secret.** It is public and built into the
  page code. Netlify's secret scanning would then fail the build.
- **`NEXT_PUBLIC_SITE_URL` is optional on the netlify.app address.** Without it, the
  site uses Netlify's own URL for each deploy, so login links on a deploy preview point
  at that preview.
- **Never set `STRIPE_API_BASE`, `RESEND_BASE_URL` or `MEDIA_STORE`.** They exist only
  for the automated tests.

### 4.3 Deploy

**Deploys → Trigger deploy → Clear cache and deploy project.** The first build takes
about 2–4 minutes. In the deploy log, look for `[db] applied 20261222000001_schema`
and `[db] applied 20261222000002_seed` (later deploys say `[db] Up to date.`). When it says **Published**, open
https://prompthouseai.netlify.app.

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
     - Bare domain: an `ALIAS`/`ANAME` record to `prompthouseai.netlify.app`, or
       the `A` record IP Netlify shows.
     - `www`: a `CNAME` to `prompthouseai.netlify.app`.
3. Netlify issues the HTTPS certificate automatically (Let's Encrypt), usually within
   minutes. Set your preferred version (`www` or bare) as **Primary domain**; the other
   redirects to it.
4. Then update everything that knows the URL:
   - Netlify: `NEXT_PUBLIC_SITE_URL=https://yourdomain.com` (Production).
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
4. **Make yourself admin** (after logging in once, which creates your profile):
   - Neon console → your project → **SQL Editor** → run:
     ```sql
     update profiles set is_admin = true where email = lower('you@example.com');
     ```
   - It takes effect on your next page load. Then `/admin` works for you, and everyone
     else gets a 404.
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
12. Turn on 2FA for Netlify, Stripe, Resend, GitHub and your domain registrar.
13. **Upload test:** in `/admin`, upload a thumbnail and a short video to a prompt.
    Both preview and play on the prompt page.

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Login link opens `localhost` or the wrong site | `NEXT_PUBLIC_SITE_URL` is wrong for that context. Fix it, then **redeploy** |
| "Login isn't configured yet" | `DATABASE_URL` is missing in Netlify (step 4). Add it and redeploy |
| Deploy log: `[db] DATABASE_URL is not set` or `Can't connect` | Add or fix `DATABASE_URL` (the **pooled** Neon string, step 1) for the Production context, then redeploy |
| Deploy log: `database feature not available for this account` | Something re-added `@netlify/database` or a `netlify/database/` folder. Remove it: this project uses Neon |
| Login link says "expired or already used" | Links work once, for 1 hour. Request a new one. If every link fails, `SESSION_SECRET` is missing or shorter than 32 characters |
| "We couldn't send the email" | Check `RESEND_API_KEY` and `EMAIL_FROM` (must be on the verified domain) and Resend → Logs |
| "Payments aren't configured yet" | `STRIPE_SECRET_KEY` is missing for this context |
| Paid, but the prompt stays locked | Stripe → Webhooks → the endpoint → failed deliveries. A 400 means the signing secret doesn't match the key's mode (test vs live) |
| Library is empty | The migrations didn't run (check the deploy log) or no prompt is published (`/admin`) |
| Deploy log: `[db] … failed:` or `was edited after being applied` | The log shows the database error. Fix it with a **new** migration; never edit one that was already applied |
| Uploads fail | Netlify → **Logs → Functions** for `/api/admin/media`. Files are limited to 30 MB and jpeg, png, webp, avif, mp4 or webm |
| Any 500 error | Netlify → **Logs → Functions** shows the server error |
| A setting changed but nothing happened | Netlify only applies variables at build time. **Trigger deploy** |
