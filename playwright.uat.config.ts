import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/uat",
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  use: {
    baseURL: "http://127.0.0.1:3100",
    headless: true,
    trace: "off",
    viewport: { width: 1280, height: 900 },
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
  webServer: {
    command: "npm run start -- --port 3100",
    url: "http://127.0.0.1:3100/api/events/force-dev",
    reuseExistingServer: false,
    timeout: 30_000,
    env: { APP_ORIGIN: "http://127.0.0.1:3100" },
  },
});

