import { defineConfig } from "@playwright/test"

/**
 * E2E configuration for the unpacked `.output/chrome-mv3` build.
 *
 * `testDir: '.'` means only files in this folder are picked up. The extension
 * browser context and the two mock servers are shared within a test (single
 * persistent context per test, workers forced to 1) — see fixtures/.
 */
export default defineConfig({
  testDir: ".",
  testMatch: "**/*.spec.ts",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 90_000,
  expect: {
    timeout: 30_000,
  },
  outputDir: "../test-results",
  reporter: [["list"]],
})
