import { expect, test } from "./fixtures/extension-fixture"

test("paragraph translation works through the floating ball toggle", async ({ extension }) => {
  await extension.seedProvider()
  const page = await extension.openPage(extension.site.url)

  // Real trigger path: the floating ball's main button has clickAction
  // "translate" by default and toggles page translation for the current tab.
  const ball = page.getByTestId("floating-main-button")
  await expect(ball).toBeVisible()
  await ball.click()

  // The translated paragraphs carry a `notranslate read-frog-translated-block-content`
  // span (see src/utils/constants/dom-labels.ts). Assert the mock marker landed.
  await expect(page.locator("span.read-frog-translated-block-content").first()).toBeVisible({
    timeout: 60_000,
  })
  await expect(page.locator("[data-para]").first()).toContainText(/MOCK_REPLY_\d+_\d+/)

  // The mock endpoint must have received real chat completions for our model.
  const completions = extension.mock.chatCompletionsForModel("mock-model")
  expect(completions.length).toBeGreaterThan(0)

  extension.assertNoErrors()
})
