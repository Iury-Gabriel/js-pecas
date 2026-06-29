import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 120_000,
  expect: {
    timeout: 12_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  webServer: [
    {
      command: "cmd /c npm --prefix backend run start",
      url: "http://localhost:4000/health",
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: "cmd /c npm run dev -- --port 3000",
      url: "http://localhost:3000/login",
      reuseExistingServer: true,
      timeout: 180_000,
      env: {
        NEXT_PUBLIC_BACKEND_URL: "http://localhost:4000",
      },
    },
  ],
})
