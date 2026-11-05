import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/live.e2e.ts",
  timeout: 60000,
  expect: { timeout: 10000 },
  workers: 1,
  fullyParallel: false,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:3200", headless: true, channel: "chrome" },
  webServer: {
    command: "npm run dev -- --port 3200",
    url: "http://127.0.0.1:3200",
    reuseExistingServer: false,
    timeout: 120000,
    env: {
      NEXT_DIST_DIR: ".next-live-tests",
      NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3200",
    },
  },
});
