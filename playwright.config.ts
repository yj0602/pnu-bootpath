import { defineConfig } from "@playwright/test";

const existingServer = process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL: existingServer ?? "http://127.0.0.1:3140",
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  },
  webServer: existingServer ? undefined : {
    command: "pnpm dev --hostname 127.0.0.1 --port 3140",
    url: "http://127.0.0.1:3140",
    reuseExistingServer: !process.env.CI,
  },
});
