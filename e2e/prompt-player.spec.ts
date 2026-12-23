import { expect, test } from "@playwright/test";

test.describe("prompt page player", () => {
  test("plays from before to after with scroll and jumps by label @mobile", async ({ page }) => {
    await page.goto("/library/monolith-studio");
    const player = page.getByRole("region", { name: "Before and after" });
    const before = player.getByRole("button", { name: "Before" });
    const after = player.getByRole("button", { name: "After" });
    await expect(before).toHaveAttribute("aria-current", "step");
    await expect(player.getByText("A plain AI-generated site")).toBeVisible();

    await after.click();
    await expect(after).toHaveAttribute("aria-current", "step");
    await expect(player.getByText("Built with this prompt")).toBeVisible();

    await before.click();
    await expect(before).toHaveAttribute("aria-current", "step");
  });

  test("reduced motion keeps the still before/after pair", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/library/monolith-studio");
    const player = page.getByRole("region", { name: "Before and after" });
    await expect(player.getByText("Built with this prompt")).toBeVisible();
    await expect(player.getByText("A plain AI-generated site")).toBeVisible();
    await expect(player.getByRole("button", { name: "After" })).toHaveCount(0);
  });
});
