import { expect, test } from "@playwright/test";
import Stripe from "stripe";
import { sql, loginAs, promptBySlug, testEmail } from "./helpers";

const WEBHOOK_SECRET = "whsec_e2e_local_test_secret"; // same as playwright.config.ts
const signer = new Stripe("sk_test_signer");

function signedWebhook(event: object, secret = WEBHOOK_SECRET) {
  const payload = JSON.stringify(event);
  return {
    headers: { "content-type": "application/json", "stripe-signature": signer.webhooks.generateTestHeaderString({ payload, secret }) },
    data: payload,
  };
}

test.describe("security", () => {
  test("security headers on pages", async ({ request }) => {
    const res = await request.get("/");
    const h = res.headers();
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["content-security-policy"]).toContain("object-src 'none'");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["x-powered-by"]).toBeUndefined();
  });

  test("no CSP violations while browsing", async ({ page }) => {
    const violations: string[] = [];
    await page.exposeFunction("reportCsp", (v: string) => violations.push(v));
    await page.addInitScript(() =>
      document.addEventListener("securitypolicyviolation", (e) =>
        (window as unknown as { reportCsp: (v: string) => void }).reportCsp(`${e.violatedDirective} ${e.blockedURI} ${e.sourceFile}`),
      ),
    );
    for (const path of ["/", "/library", "/library/monolith-studio", "/pricing", "/free", "/login", "/tokushoho"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await page.mouse.wheel(0, 2000);
    }
    // Exercise client-side validation too (library filters parse the URL with zod).
    await page.goto("/library");
    await page.getByRole("button", { name: "Free", exact: true }).click();
    await expect(page).toHaveURL(/access=free/);
    expect(violations).toEqual([]);
  });

  test("webhook rejects missing and forged signatures", async ({ request }) => {
    expect((await request.post("/api/webhooks/stripe", { data: "{}" })).status()).toBe(400);
    const forged = signedWebhook({ id: "evt_forged", type: "checkout.session.completed", data: { object: {} } }, "whsec_wrong");
    expect((await request.post("/api/webhooks/stripe", forged)).status()).toBe(400);
  });

  test("a lost dispute removes access; replays are ignored", async ({ request, page }) => {
    const userId = await loginAs(page, testEmail("dispute"));
    const prompt = await promptBySlug("orbit-product-scene");
    const pi = `pi_e2e_${Date.now()}`;
    await sql(
      `insert into purchases (user_id, prompt_id, kind, status, stripe_session_id, stripe_payment_intent, amount_cents, currency)
       values ($1, $2, 'single', 'paid', $3, $4, 2900, 'usd')`,
      [userId, prompt.id, `cs_test_e2e_${Date.now()}`, pi],
    );
    await page.goto("/library/orbit-product-scene");
    await expect(page.getByLabel(`Prompt text for ${prompt.title}`)).toBeVisible();

    const won = signedWebhook({ id: `evt_won_${pi}`, type: "charge.dispute.closed", data: { object: { object: "dispute", status: "won", payment_intent: pi } } });
    expect(await (await request.post("/api/webhooks/stripe", won)).json()).toMatchObject({ result: { status: "ignored" } });

    const lost = signedWebhook({ id: `evt_lost_${pi}`, type: "charge.dispute.closed", data: { object: { object: "dispute", status: "lost", payment_intent: pi } } });
    expect(await (await request.post("/api/webhooks/stripe", lost)).json()).toMatchObject({ result: { status: "refunded" } });
    expect(await (await request.post("/api/webhooks/stripe", lost)).json()).toMatchObject({ duplicate: true });

    await page.reload();
    await expect(page.getByRole("heading", { name: "This prompt is locked" })).toBeVisible();
  });

  test("checkout refuses cross-site requests", async ({ page, baseURL }) => {
    await loginAs(page, testEmail("csrf"));
    const prompt = await promptBySlug("monolith-studio");
    const post = (origin?: string) =>
      page.request.post("/api/checkout", {
        headers: { "content-type": "application/json", ...(origin ? { origin } : {}) },
        data: { kind: "single", promptId: prompt.id },
      });
    expect((await post("https://evil.example")).status()).toBe(403);
    expect((await post(baseURL)).status()).toBe(200);
  });

  test("admin endpoints are invisible to non-admins", async ({ page }) => {
    await loginAs(page, testEmail("snoop"));
    expect((await page.request.get("/admin/emails/export")).status()).toBe(404);
    // A forged server-action POST to an admin route does nothing.
    const res = await page.request.post("/admin/prompts/new", { headers: { "next-action": "0".repeat(42) }, data: "[]" });
    expect(res.status()).toBe(404);
  });
});
