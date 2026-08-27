import type { ProviderConfig } from "@/types/config/provider"
import { describe, expect, it } from "vitest"
import { DEFAULT_CONFIG } from "@/utils/constants/config"
import { getUsableProviderIdsForCapability } from "../provider-availability"
import { canProviderRefGenerateText } from "../provider-ref"

function providerById(id: string): ProviderConfig {
  const provider = DEFAULT_CONFIG.providersConfig.find((item) => item.id === id)
  if (!provider) throw new Error(`Provider "${id}" not found`)
  return provider
}

describe("getUsableProviderIdsForCapability", () => {
  it("keeps enabled local providers that match the capability", () => {
    const ids = getUsableProviderIdsForCapability("pageTranslation", [
      providerById("openai-compatible-default"),
    ])

    expect(ids).toEqual(["openai-compatible-default"])
  })

  it("drops disabled providers", () => {
    const ids = getUsableProviderIdsForCapability("pageTranslation", [
      providerById("openai-compatible-default"),
      { ...providerById("openai-compatible-default"), id: "disabled-provider", enabled: false },
    ])

    expect(ids).toEqual(["openai-compatible-default"])
  })

  it("returns nothing when no provider matches the capability", () => {
    expect(getUsableProviderIdsForCapability("pageTranslation", [])).toEqual([])
  })
})

describe("canProviderRefGenerateText", () => {
  it("accepts a local LLM provider", () => {
    expect(
      canProviderRefGenerateText({
        kind: "local",
        config: providerById("openai-compatible-default"),
      }),
    ).toBe(true)
  })
})
