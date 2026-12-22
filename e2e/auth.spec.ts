import { expect, test } from "@playwright/test";
import { APP_URL, loginAs, loginLinkFrom, sql, testEmail, waitForEmail } from "./helpers";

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

  test("session cookie is httpOnly, signed and ended by logout", async ({ page, browser }) => {
    const email = testEmail("cookie");
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Email me a login link" }).click();
    await page.goto(loginLinkFrom((await waitForEmail(email, /login link/i)).html));
    const session = (await page.context().cookies()).find((c) => c.name === "ph_session");
    expect(session).toBeDefined();
    expect(session!.httpOnly).toBe(true);
    expect(session!.sameSite).toBe("Lax");
    expect(await page.evaluate(() => document.cookie)).not.toContain("ph_session");

    // A tampered cookie is ignored.
    const forged = await browser.newContext();
    const [body] = session!.value.split(".");
    await forged.addCookies([{ name: "ph_session", value: `${body}.AAAA`, url: APP_URL }]);
    const forgedPage = await forged.newPage();
    await forgedPage.goto("/account");
    await expect(forgedPage).toHaveURL(/\/login/);

    // A copy of the real cookie works until logout, then never again.
    const copy = await browser.newContext();
    await copy.addCookies([{ name: "ph_session", value: session!.value, url: APP_URL }]);
    const copyPage = await copy.newPage();
    await copyPage.goto("/account");
    await expect(copyPage.getByRole("heading", { name: "Welcome back." })).toBeVisible();
    await page.goto("/account");
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/$/);
    await copyPage.reload();
    await expect(copyPage.getByRole("heading", { name: "Welcome back." })).toHaveCount(0);
    await expect(copyPage.getByText(email)).toHaveCount(0);
    await forged.close();
    await copy.close();
  });

  test("expired login links are rejected", async ({ page }) => {
    const email = testEmail("expired");
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Email me a login link" }).click();
    const link = loginLinkFrom((await waitForEmail(email, /login link/i)).html);
    await sql("update login_tokens set expires_at = now() - interval '1 minute' where email = $1", [email]);
    await page.goto(link);
    await expect(page).toHaveURL(/\/login\?error=link/);
    expect(await sql("select 1 from profiles where email = $1", [email])).toHaveLength(0);
  });

  test("admin status is checked live, not stored in the cookie", async ({ page }) => {
    const userId = await loginAs(page, testEmail("promoted"));
    expect((await page.goto("/admin"))?.status()).toBe(404);
    await sql("update profiles set is_admin = true where id = $1", [userId]);
    expect((await page.goto("/admin"))?.status()).toBe(200);
    await sql("update profiles set is_admin = false where id = $1", [userId]);
    expect((await page.goto("/admin"))?.status()).toBe(404);
  });
});
