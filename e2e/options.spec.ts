import { expect, test } from "./fixtures/extension-fixture"

test("options renders the providers (AI) section", async ({ extension }) => {
  const page = await extension.openExtensionEntry("options")

  // The options app routes "/" to the API providers page.
  await expect(page.getByText("API Providers", { exact: true }).first()).toBeVisible()
  await expect(page.getByText("Provider config", { exact: true })).toBeVisible()
  await expect(page.getByText("Local Model", { exact: true }).first()).toBeVisible()
  await expect(page.locator('[data-provider-id="openai-compatible-default"]')).toBeVisible()

  extension.assertNoErrors()
})

test("options navigation reaches the floating button page", async ({ extension }) => {
  const page = await extension.openExtensionEntry("options")

  await page.getByText("Overlay Tools", { exact: true }).click()
  await page.getByText("Floating Button", { exact: true }).first().click()
  await expect(page.getByAltText("Floating button demo")).toBeVisible()

  extension.assertNoErrors()
})
