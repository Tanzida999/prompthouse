import { expect, test } from "@playwright/test";
import { APP_URL, fingerprint, loginAs, sql, testEmail } from "./helpers";

test.describe("admin", () => {
  test("non-admins get a 404", async ({ page }) => {
    expect((await page.goto("/admin"))?.status()).toBe(404);
    await loginAs(page, testEmail("notadmin"));
    expect((await page.goto("/admin/prompts/new"))?.status()).toBe(404);
  });

  test("create, publish and unlock a prompt", async ({ page, browser }) => {
    const email = testEmail("admin");
    const userId = await loginAs(page, email);
    await sql("update profiles set is_admin = true where id = $1", [userId]);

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

  test("uploads large media in chunks and serves byte ranges", async ({ page, request }) => {
    const userId = await loginAs(page, testEmail("uploader"));
    await sql("update profiles set is_admin = true where id = $1", [userId]);

    // 9 MB "video": three chunks (4 MiB + 4 MiB + rest), deterministic bytes.
    const size = 9 * 1000 * 1000;
    const bytes = Buffer.alloc(size);
    for (let i = 0; i < size; i++) bytes[i] = (i * 31 + 7) % 251;

    await page.goto("/admin/prompts/new");
    const picker = page.locator('input[type="file"][accept*="video/mp4"]').first();
    await expect(picker).toBeEnabled(); // disabled until the page's script is ready
    await picker.setInputFiles({
      name: "preview.mp4",
      mimeType: "video/mp4",
      buffer: bytes,
    });
    const urlField = page.getByRole("textbox", { name: "Preview video (card hover)" });
    await expect(urlField).toHaveValue(/^\/media\/prompts\/new\/preview_video-[0-9a-f-]{36}\.mp4$/, { timeout: 30_000 });
    const url = await urlField.inputValue();

    const full = await request.get(url);
    expect(full.status()).toBe(200);
    expect(full.headers()["content-type"]).toBe("video/mp4");
    expect(Buffer.compare(await full.body(), bytes)).toBe(0);

    const across = await request.get(url, { headers: { Range: "bytes=4194300-4194310" } });
    expect(across.status()).toBe(206);
    expect(across.headers()["content-range"]).toBe(`bytes 4194300-4194303/${size}`);
    expect(Buffer.compare(await across.body(), bytes.subarray(4194300, 4194304))).toBe(0);

    const tail = await request.get(url, { headers: { Range: "bytes=-10" } });
    expect(tail.status()).toBe(206);
    expect(Buffer.compare(await tail.body(), bytes.subarray(size - 10))).toBe(0);

    // Nobody else can write chunks, and unknown keys are 404.
    const chunkUrl = `/api/admin/media?key=${encodeURIComponent(url.slice("/media/".length))}&part=0`;
    expect((await request.post(chunkUrl, { data: "x" })).status()).toBe(403); // no Origin: cross-site check
    expect((await request.post(chunkUrl, { data: "x", headers: { Origin: APP_URL } })).status()).toBe(404); // not an admin
    expect((await request.get("/media/prompts/new/thumbnail-00000000-0000-0000-0000-000000000000.png")).status()).toBe(404);
  });
});
