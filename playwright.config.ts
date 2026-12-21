import { defineConfig } from "@playwright/test";
const port = process.env.QA_PORT || "3088";
if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535)
  throw new Error("Neispravan QA_PORT");
const baseURL = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: "qa",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 20000,
  use: {
    baseURL,
    browserName: "chromium",
    launchOptions: { executablePath: process.env.QA_CHROME || undefined },
  },
  webServer: {
    command: "node server/start.ts",
    url: baseURL + "/api/health",
    timeout: 45000,
    reuseExistingServer: false,
    env: { PORT: port, STAFF_CODE: "qa-only", STOL_TEST: "1", NODE_ENV: "test" },
  },
});
