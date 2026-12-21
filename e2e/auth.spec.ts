import { expect, test } from "@playwright/test";
import { loginLinkFrom, testEmail, waitForEmail } from "./helpers";

test.describe("login (magic link)", () => {
  test("account requires login and keeps the destination", async ({ page }) => {
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login\?next=%2Faccount/);
  });

  test("email → link → logged in → log out", async ({ page }) => {
    const email = testEmail("login");
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Email me a login link" }).click();
    await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();

    const mail = await waitForEmail(email, /login link/i);
    await page.goto(loginLinkFrom(mail.html));
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();

    // A used link can't be replayed.
    const replay = await page.context().browser()!.newContext();
    const other = await replay.newPage();
    await other.goto(loginLinkFrom(mail.html));
    await expect(other).toHaveURL(/\/login\?error=link/);
    await replay.close();

    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login/);
  });

  test("session cookie is httpOnly", async ({ page }) => {
    const email = testEmail("cookie");
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Email me a login link" }).click();
    await page.goto(loginLinkFrom((await waitForEmail(email, /login link/i)).html));
    const auth = (await page.context().cookies()).filter((c) => c.name.includes("auth-token"));
    expect(auth.length).toBeGreaterThan(0);
    for (const c of auth) expect(c.httpOnly).toBe(true);
    expect(await page.evaluate(() => document.cookie)).not.toContain("auth-token");
  });
});
