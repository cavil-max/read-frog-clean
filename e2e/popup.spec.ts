import { expect, test } from "./fixtures/extension-fixture"

test("popup renders its main UI and reports no console errors", async ({ extension }) => {
  const page = await extension.openExtensionEntry("popup")

  // Main surfaces of the popup: translate toggle, language selectors, footer.
  await expect(page.getByText("Translate", { exact: true })).toBeVisible()
  await expect(page.getByRole("combobox", { name: "Target" })).toBeVisible()
  await expect(page.getByText("Simplified Chinese (简体中文)", { exact: true })).toBeVisible()
  await expect(page.getByText("Options", { exact: true })).toBeVisible()
  await expect(page.getByText("More", { exact: true })).toBeVisible()
  await expect(page.getByText("1.46.5", { exact: true })).toBeVisible()

  extension.assertNoErrors()
})
