import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 120_000,
  expect: { timeout: 12_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3100",
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  webServer: [
    {
      command: "cmd /c \"set PORT=4100&& npm --prefix backend run start\"",
      url: "http://localhost:4100/health",
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: "cmd /c \"set NEXT_PUBLIC_BACKEND_URL=http://localhost:4100&& npm run dev -- --port 3100\"",
      url: "http://localhost:3100/login",
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
})
