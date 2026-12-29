import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";

// Use a browser that is already on the machine when there is one; without it,
// Playwright looks for the one from `playwright install`.
const chromium = process.env.PLAYWRIGHT_CHROMIUM_PATH ?? "/opt/pw-browsers/chromium";

const launchOptions = existsSync(chromium) ? { executablePath: chromium } : {};

// Every page is also opened in the engines of Firefox and Safari where they are
// installed: `npx playwright install firefox webkit`, then ALL_BROWSERS=1.
const others = process.env.ALL_BROWSERS ? (["firefox", "webkit"] as const) : [];

export default defineConfig({
  testDir: "./e2e",
  timeout: 30000,
  retries: 1,
  workers: 3,
  use: {
    baseURL: "http://localhost:8765",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "PORT=8765 pnpm start",
    port: 8765,
    reuseExistingServer: true,
    timeout: 60000,
  },
  projects: [
    {
      name: "setup",
      testMatch: /auth\.setup\.ts/,
      use: { launchOptions },
    },
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        launchOptions,
        storageState: "e2e/.auth/user.json",
      },
      dependencies: ["setup"],
      testIgnore: /auth\.setup\.ts/,
    },
    ...others.map((browserName) => ({
      name: browserName,
      use: { browserName, storageState: "e2e/.auth/user.json" },
      dependencies: ["setup"],
      testMatch: /(dashboard|places|link-relatives)\.spec\.ts/,
    })),
  ],
});
