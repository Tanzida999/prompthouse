import { expect, test } from "@playwright/test";

test.describe("homepage scroll reel", () => {
  test("plays with scroll, jumps by chapter and links to the prompt @mobile", async ({ page }) => {
    await page.goto("/");
    const chapters = page.getByRole("list", { name: "Chapters" }).getByRole("button");
    await expect(chapters).toHaveCount(6);
    await expect(chapters.first()).toHaveAttribute("aria-current", "step");

    // Jump to the third chapter: it becomes current and its caption shows.
    const third = chapters.nth(2);
    const title = (await third.innerText()).trim() || (await third.textContent())!.trim();
    await third.click();
    await expect(third).toHaveAttribute("aria-current", "step");
    await expect(page.getByRole("heading", { level: 3, name: title })).toBeVisible();

    // Scrolling back to the top rewinds to the first chapter.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(chapters.first()).toHaveAttribute("aria-current", "step");

    await third.click();
    await page.getByRole("link", { name: `View prompt: ${title}` }).click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  });

  test("reduced motion shows still frames, no pinned player", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Watch each prompt build itself." })).toBeVisible();
    await expect(page.getByRole("list", { name: "Chapters" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /^View prompt: / })).toHaveCount(6);
  });
});
