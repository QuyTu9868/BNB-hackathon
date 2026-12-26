import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  expect: { timeout: 30_000 },
  workers: 2,
  fullyParallel: true,
  use: { baseURL: "http://localhost:3000", viewport: { width: 1280, height: 900 } },
  projects: [
    { name: "main", testMatch: /(story|guards|deploy|burner)\.spec/ },
    // Moves the chain's clock forward, so it runs last and one test at a time.
    { name: "time", testMatch: /time\.spec/, fullyParallel: false, dependencies: ["main"] },
  ],
  webServer: {
    command: "node scripts/local.mjs",
    url: "http://localhost:3000",
    timeout: 120_000,
    reuseExistingServer: true,
    gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
  },
});
