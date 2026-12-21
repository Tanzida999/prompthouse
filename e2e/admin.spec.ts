import { expect, test } from "@playwright/test";
import { admin, fingerprint, loginAs, testEmail } from "./helpers";

test.describe("admin", () => {
  test("non-admins get a 404", async ({ page }) => {
    expect((await page.goto("/admin"))?.status()).toBe(404);
    await loginAs(page, testEmail("notadmin"));
    expect((await page.goto("/admin/prompts/new"))?.status()).toBe(404);
  });

  test("create, publish and unlock a prompt", async ({ page, browser }) => {
    const email = testEmail("admin");
    const userId = await loginAs(page, email);
    await admin.from("profiles").update({ is_admin: true }).eq("id", userId);

    const slug = `e2e-prompt-${Date.now()}`;
    const body = `# E2E prompt\n\nThis line is the secret body of ${slug} and must only be shown to buyers.\n\nBuild a scroll-driven site.`;

    await page.goto("/admin/prompts/new");
    await page.getByLabel("Title").fill("E2E Aurora Prompt");
    await page.getByLabel("Slug").fill(slug);
    await page.getByLabel("Short description").fill("Created by the end-to-end suite.");
    await page.getByLabel("Access").selectOption("premium");
    await page.getByLabel("Prompt body (secret — only buyers see this)").fill(body);
    await page.getByLabel("Published (visible in the library)").check();
    await page.getByRole("button", { name: "Create prompt" }).click();
    await expect(page).toHaveURL(/\/admin\/prompts\/[0-9a-f-]{36}\?created=1/);

    // Public catalog shows it; the admin can read the body.
    await page.goto(`/library/${slug}`);
    await expect(page.getByRole("heading", { level: 1, name: "E2E Aurora Prompt" })).toBeVisible();
    await expect(page.getByLabel("Prompt text for E2E Aurora Prompt")).toContainText(fingerprint(body));

    // A visitor sees it listed but locked.
    const visitor = await browser.newContext();
    const v = await visitor.newPage();
    await v.goto("/library?q=aurora");
    await expect(v.getByRole("link", { name: /E2E Aurora Prompt/ }).first()).toBeVisible();
    await v.goto(`/library/${slug}`);
    await expect(v.getByRole("heading", { level: 1, name: "E2E Aurora Prompt" })).toBeVisible();
    expect(await v.content()).not.toContain(fingerprint(body));
    await visitor.close();
  });
});
