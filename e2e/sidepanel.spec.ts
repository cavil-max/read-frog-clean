import { expect, test } from "./fixtures/extension-fixture"

test("sidepanel entry renders (the built sidepanel.html shell)", async ({ extension }) => {
  await extension.seedProvider()
  const page = await extension.openExtensionEntry("sidepanel")

  await expect(page).toHaveTitle(/Side Panel/)
  await expect(page.getByText("Read Frog", { exact: true })).toBeVisible()
  // Shell copy hard-coded in src/entrypoints/sidepanel/main.tsx.
  await expect(page.getByText("Side Panel is coming soon.", { exact: true })).toBeVisible()

  // The placeholder sidepanel must not issue any LLM traffic.
  expect(extension.mock.chatCompletionsCount()).toBe(0)

  extension.assertNoErrors()
})

// FINDING (E2E audit): the audited "AI sidepanel chat" does not exist in this fork —
// `src/entrypoints/sidepanel/main.tsx` renders only the placeholder shell, there is no
// chat surface in any entrypoint, and the sidepanel issues zero LLM traffic. This spec
// stays as the audit slot: flip `test.fixme` back to `test` once chat ships.
test("AI sidepanel chat streams a reply for a typed message", async ({ extension }) => {
  await extension.seedProvider()
  await extension.openExtensionEntry("sidepanel")

  test.fixme(
    true,
    "AI sidepanel chat is not implemented in this fork: sidepanel.html is a placeholder; re-enable this audit when the chat feature ships",
  )
})
