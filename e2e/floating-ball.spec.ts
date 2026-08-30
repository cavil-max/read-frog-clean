import type { E2EChromeApi } from "./fixtures/extension-fixture"
import { expect, test } from "./fixtures/extension-fixture"

declare const chrome: E2EChromeApi

test("floating ball is injected on pages and its menu opens", async ({ extension }) => {
  await extension.seedProvider()
  const page = await extension.openPage(extension.site.url)

  const ball = page.getByTestId("floating-main-button")
  await expect(ball).toBeVisible()

  // Hovering the ball expands the control cluster; the close-menu (X) control
  // is the real dropdown trigger the side content registers.
  await ball.hover()
  const optionsButton = page.getByRole("button", { name: "Floating button options" })
  await expect(optionsButton).toBeVisible()
  await optionsButton.click()
  await expect(page.getByText("Disable for this site", { exact: true })).toBeVisible()

  extension.assertNoErrors()
})

test("'Disable for this site' persists and hides the ball after reload", async ({ extension }) => {
  await extension.seedProvider()
  const page = await extension.openPage(extension.site.url)

  const ball = page.getByTestId("floating-main-button")
  await expect(ball).toBeVisible()
  await ball.hover()
  const optionsButton = page.getByRole("button", { name: "Floating button options" })
  await optionsButton.click()
  await page.getByText("Disable for this site", { exact: true }).click()

  // The write goes through the config atom's async storage pipeline.
  await expect
    .poll(() =>
      extension.evaluateInServiceWorker(async () => {
        const { config } = (await chrome.storage.local.get("config")) as {
          config: { floatingButton: { disabledFloatingButtonPatterns?: string[] } }
        }
        return config.floatingButton.disabledFloatingButtonPatterns ?? []
      }),
    )
    .toContain("127.0.0.1")

  await page.reload()
  await expect(page.getByTestId("floating-main-button")).toHaveCount(0)

  extension.assertNoErrors()
})
