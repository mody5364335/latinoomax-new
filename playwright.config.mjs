import { defineConfig } from "@playwright/test";

// CHROME_PATH lets a machine use an installed Chrome instead of `npx playwright install chromium`.
export default defineConfig({
  testDir: "tests",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4173",
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  webServer: { command: "node scripts/serve.mjs", url: "http://127.0.0.1:4173/admin.html", reuseExistingServer: true },
});
