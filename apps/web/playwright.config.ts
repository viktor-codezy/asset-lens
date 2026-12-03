import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  snapshotPathTemplate: "{testDir}/screenshots/{arg}{ext}",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  projects: [
    { name: "sign-in", testMatch: "signIn.setup.ts" },
    {
      name: "app",
      testMatch: "*.spec.ts",
      dependencies: ["sign-in"],
      use: { storageState: "test-results/.auth/session.json" },
    },
    {
      name: "visual",
      testMatch: "*.visual.ts",
      dependencies: ["sign-in"],
      use: {
        storageState: "test-results/.auth/session.json",
        viewport: { width: 1280, height: 800 },
        locale: "en-US",
        timezoneId: "UTC",
      },
    },
  ],
  use: { baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000", trace: "retain-on-failure" },
});
