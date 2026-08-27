import { describe, expect, it } from "vitest"
import { normalizeTranslationOutput } from "../translation-output-normalization"

describe("normalizeTranslationOutput", () => {
  const provider = { provider: "openai-compatible" as const }

  it("returns plain text unchanged for the local provider", () => {
    expect(normalizeTranslationOutput(provider, "&quot;Dichiarazione&quot;")).toBe(
      "&quot;Dichiarazione&quot;",
    )
    expect(normalizeTranslationOutput(provider, "A&amp;B")).toBe("A&amp;B")
  })
})
