import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end suite. Runs against a PRODUCTION build (`next start`) plus a
 * local Stripe/Resend stand-in (e2e/mocks/server.ts), and the local
 * database (`npm run db:start && npm run db:migrate`). Nothing leaves your machine.
 *
 *   npm run test:e2e        # build + run everything
 *   npx playwright test     # run again without rebuilding
 */
const APP_PORT = 3100; // must match NEXT_PUBLIC_SITE_URL used for the build
const MOCK_PORT = 4010;
export const APP_URL = `http://localhost:${APP_PORT}`;
export const MOCK_URL = `http://localhost:${MOCK_PORT}`;
const WEBHOOK_SECRET = "whsec_e2e_local_test_secret";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: process.env.CI ? 1 : 2,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  use: {
    baseURL: APP_URL,
    trace: "off",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: [
    {
      command: "node e2e/mocks/server.ts",
      url: `${MOCK_URL}/__health`,
      reuseExistingServer: false,
      env: { MOCK_PORT: String(MOCK_PORT), APP_URL, STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET },
    },
    {
      command: `npx next start -p ${APP_PORT}`,
      url: APP_URL,
      timeout: 60_000,
      reuseExistingServer: false,
      stdout: "ignore",
      env: {
        // Test-mode keys: payments and email go to the local stand-in.
        STRIPE_SECRET_KEY: "sk_test_e2e_local",
        STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
        STRIPE_API_BASE: MOCK_URL,
        STRIPE_LIFETIME_PRICE_ID: "",
        RESEND_API_KEY: "re_e2e_local",
        RESEND_BASE_URL: MOCK_URL,
        EMAIL_FROM: "PromptHouse <hello@example.com>",
        MEDIA_STORE: "local",
      },
    },
  ],
});
