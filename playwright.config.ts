import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/platform.spec.ts",
  fullyParallel: false,
  use: { baseURL: "http://127.0.0.1:3100", headless: true, channel: "chrome" },
  webServer: {
    command: "npm run dev -- --port 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    env: {
      NEXT_DIST_DIR: ".next-demo-tests",
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
      SUPABASE_SERVICE_ROLE_KEY: "",
      NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3100",
    },
    timeout: 120000,
  },
  reporter: "list",
});
