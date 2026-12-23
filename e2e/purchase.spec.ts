import { expect, test } from "@playwright/test";
import { sql, fingerprint, loginAs, promptBySlug, secretBody, testEmail, waitForEmail } from "./helpers";

test.describe("buy a single prompt → unlock → copy", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("locked prompt never ships the real text", async ({ page, request }) => {
    const prompt = await promptBySlug("monolith-studio");
    const line = fingerprint(await secretBody(prompt.id));

    // Logged out: raw HTML (incl. the RSC payload) has no trace of the body.
    const html = await (await request.get("/library/monolith-studio")).text();
    expect(html).not.toContain(line);

    // Logged in without access: still locked, still no body anywhere.
    await loginAs(page, testEmail("locked"), "/library/monolith-studio");
    await expect(page.getByRole("heading", { name: "This prompt is locked" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Unlock the prompt" })).toBeVisible();
    await expect(page.getByText("In your library")).toHaveCount(0);
    expect(await page.content()).not.toContain(line);
  });

  test("checkout, webhook, success page, unlocked prompt, copy, receipt", async ({ page }) => {
    const email = testEmail("single");
    const prompt = await promptBySlug("monolith-studio");
    const body = await secretBody(prompt.id);
    const userId = await loginAs(page, email, "/library/monolith-studio");

    await page.getByRole("button", { name: /Buy this prompt/ }).click();
    // Stand-in for Stripe's hosted checkout.
    await expect(page.getByRole("heading", { name: "Mock checkout" })).toBeVisible();
    await expect(page.getByText("Amount: 29.00 USD")).toBeVisible();
    await page.getByRole("button", { name: "Pay" }).click();

    await expect(page).toHaveURL(/\/checkout\/success\?session_id=cs_test_/);
    await expect(page.getByText("“Monolith Studio” is yours.")).toBeVisible();
    await page.getByRole("link", { name: "Open my prompt" }).click();

    await expect(page).toHaveURL(/\/library\/monolith-studio/);
    const text = page.getByLabel("Prompt text for Monolith Studio");
    await expect(text).toContainText(fingerprint(body));
    // The header button speaks to an owner, not a buyer.
    await expect(page.getByText("In your library")).toBeVisible();
    await expect(page.getByRole("link", { name: "Go to your prompt" })).toHaveAttribute("href", "#prompt");
    await expect(page.getByRole("link", { name: "Unlock the prompt" })).toHaveCount(0);
    await page.getByRole("button", { name: "Copy prompt" }).click();
    await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(body);

    // Exactly one purchase row, and a receipt email.
    const rows = await sql("select kind, status, amount_cents from purchases where user_id = $1", [userId]);
    expect(rows).toEqual([{ kind: "single", status: "paid", amount_cents: 2900 }]);
    await waitForEmail(email, /Your receipt — Monolith Studio/);

    // Other premium prompts stay locked.
    await page.goto("/library/orbit-product-scene");
    await expect(page.getByRole("heading", { name: "This prompt is locked" })).toBeVisible();

    // Buying again is refused.
    await page.goto("/library/monolith-studio");
    await expect(page.getByRole("button", { name: /Buy this prompt/ })).toHaveCount(0);
  });

  test("logged-out buyers are sent to login first", async ({ page }) => {
    await page.goto("/library/monolith-studio");
    await page.getByRole("link", { name: /Buy this prompt/ }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Flibrary%2Fmonolith-studio/);
  });
});
