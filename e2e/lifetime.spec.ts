import { expect, test } from "@playwright/test";
import { sql, fingerprint, loginAs, promptBySlug, secretBody, testEmail, waitForEmail } from "./helpers";

test("Lifetime unlocks every premium prompt", async ({ page }) => {
  const email = testEmail("lifetime");
  const userId = await loginAs(page, email, "/account");
  await expect(page.getByText("Free plan")).toBeVisible();

  await page.getByRole("button", { name: "Upgrade to Lifetime" }).click();
  await expect(page.getByText("Amount: 149.00 USD")).toBeVisible();
  await page.getByRole("button", { name: "Pay" }).click();
  await expect(page.getByText("Lifetime unlocked.")).toBeVisible();

  const [profile] = await sql<{ has_lifetime: boolean }>("select has_lifetime from profiles where id = $1", [userId]);
  expect(profile?.has_lifetime).toBe(true);
  await waitForEmail(email, /Your receipt — PromptHouse Lifetime/);

  for (const slug of ["orbit-product-scene", "paper-atelier"]) {
    const prompt = await promptBySlug(slug);
    await page.goto(`/library/${slug}`);
    await expect(page.getByLabel(`Prompt text for ${prompt.title}`)).toContainText(fingerprint(await secretBody(prompt.id)));
  }

  await page.goto("/account");
  await expect(page.getByText("Lifetime", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Upgrade to Lifetime" })).toHaveCount(0);
});
