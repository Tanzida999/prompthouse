import { expect, test } from "@playwright/test";
import { admin, fingerprint, loginLinkFrom, promptBySlug, secretBody, testEmail, waitForEmail } from "./helpers";

test("free prompt for an email @mobile", async ({ page }) => {
  const email = testEmail("free");
  await page.goto("/free");
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByLabel(/Send me new prompts/).check();
  await page.getByRole("button", { name: "Send my free prompt" }).click();
  await expect(page.getByText("Check your inbox — your login link is on its way.")).toBeVisible();

  const { data: signup } = await admin.from("email_signups").select("source, marketing_consent").eq("email", email).single();
  expect(signup).toEqual({ source: "free-page", marketing_consent: true });

  const mail = await waitForEmail(email, /free PromptHouse prompt/);
  await page.goto(loginLinkFrom(mail.html));
  await expect(page).toHaveURL(/\/library\/velvet-scroll-hero/);
  const prompt = await promptBySlug("velvet-scroll-hero");
  await expect(page.getByLabel("Prompt text for Velvet Scroll Hero")).toContainText(fingerprint(await secretBody(prompt.id)));
});

test("free prompt asks logged-out visitors to log in, without the text", async ({ page }) => {
  const prompt = await promptBySlug("velvet-scroll-hero");
  await page.goto("/library/velvet-scroll-hero");
  await expect(page.getByRole("heading", { name: "Free with a login" })).toBeVisible();
  expect(await page.content()).not.toContain(fingerprint(await secretBody(prompt.id)));
});
