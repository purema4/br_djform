import { defineConfig, devices } from "@playwright/test"

// End-to-end tests run against a production build. They always run inside the official
// Playwright Docker image (CI and `npm run test:e2e:docker`), so screenshots match pixel for pixel.
const PORT = 3100

export default defineConfig({
  testDir: "e2e",
  snapshotPathTemplate: "{testDir}/__screenshots__/{testFilePath}/{arg}-{projectName}{ext}",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: "disabled" } },
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: "en-US",
    timezoneId: "America/Toronto",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    // Fixed public values so the build doesn't depend on whoever runs it (.env is ignored for these).
    command: `npm run build && npm run start -- -p ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    timeout: 300_000,
    reuseExistingServer: false,
    env: {
      NEXT_PUBLIC_SITE_TITLE: "DJ Registration",
      NEXT_PUBLIC_SITE_DESCRIPTION: "End-to-end test build",
      NEXT_PUBLIC_SITE_LOGOS: "/logo.png",
      NEXT_PUBLIC_HCAPTCHA_SITEKEY: "10000000-ffff-ffff-ffff-000000000001", // hCaptcha's public test key
    },
  },
})
