import { expect, test } from "@playwright/test";

test.describe("library browse + filter @mobile", () => {
  test("filters, search and URL state", async ({ page }) => {
    await page.goto("/library");
    const count = page.getByText(/^\d+ prompts?$/);
    await expect(count).toHaveText(/^\d+ prompts$/);
    const total = Number((await count.textContent())!.split(" ")[0]);
    expect(total).toBeGreaterThanOrEqual(6);

    // Access: Free
    await page.getByRole("button", { name: "Free", exact: true }).click();
    await expect(page).toHaveURL(/access=free/);
    await expect(count).toHaveText("1 prompt");
    await expect(page.getByRole("link", { name: /Velvet Scroll Hero/ }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Free", exact: true })).toHaveAttribute("aria-pressed", "true");

    // Clear, then Type: 3D
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(count).toHaveText(`${total} prompts`);
    await page.getByRole("button", { name: "3D", exact: true }).click();
    await expect(page).toHaveURL(/type=3d/);
    await expect(page.getByRole("link", { name: /Orbit Product Scene/ }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Monolith Studio/ })).toHaveCount(0);

    // Search (combined with a cleared filter)
    await page.getByRole("button", { name: "Clear filters" }).click();
    await page.getByRole("searchbox", { name: "Search prompts" }).fill("monolith");
    await expect(count).toHaveText("1 prompt");
    await expect(page).toHaveURL(/q=monolith/);
    await page.getByRole("searchbox", { name: "Search prompts" }).fill("zzzz-nothing");
    await expect(page.getByText("Nothing matches — yet.")).toBeVisible();
  });

  test("filters survive a reload (deep link)", async ({ page }) => {
    await page.goto("/library?tone=light");
    await expect(page.getByRole("button", { name: "Light", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("link", { name: /Paper Atelier/ }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Monolith Studio/ })).toHaveCount(0);
  });

  test("card opens the detail page", async ({ page }) => {
    await page.goto("/library");
    await page.getByRole("link", { name: /Monolith Studio/ }).first().click();
    await expect(page).toHaveURL(/\/library\/monolith-studio/);
    await expect(page.getByRole("heading", { level: 1, name: "Monolith Studio" })).toBeVisible();
  });
});
