import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "qa",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 20000,
  use: {
    baseURL: "http://127.0.0.1:3088",
    browserName: "chromium",
    launchOptions: { executablePath: process.env.QA_CHROME || undefined },
  },
  webServer: {
    command: "node server/start.ts",
    url: "http://127.0.0.1:3088/api/health",
    timeout: 45000,
    reuseExistingServer: false,
    env: { PORT: "3088", STAFF_CODE: "qa-only", STOL_TEST: "1" },
  },
});
