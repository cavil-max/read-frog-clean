import type { PartialDeep } from "type-fest"
import type { ProviderConfig } from "@/types/config/provider"
import { createStore } from "jotai"
import { describe, expect, it } from "vitest"
import { DEFAULT_CONFIG } from "@/utils/constants/config"
import { DEFAULT_PROVIDER_CONFIG } from "@/utils/constants/providers"
import { featureProviderRefAtom, updateLLMProviderConfig, updateProviderConfig } from "../provider"

describe("provider config updates", () => {
  it("merges nested LLM model updates without changing untouched fields", () => {
    const result = updateLLMProviderConfig(DEFAULT_PROVIDER_CONFIG["openai-compatible"], {
      model: {
        customModel: "gpt-5-custom",
        isCustomModel: true,
      },
    })

    expect(result.model).toEqual({
      ...DEFAULT_PROVIDER_CONFIG["openai-compatible"].model,
      customModel: "gpt-5-custom",
      isCustomModel: true,
    })
    expect(result.provider).toBe("openai-compatible")
  })

  it("merges provider option objects and preserves the rest of the config", () => {
    const result = updateProviderConfig(DEFAULT_PROVIDER_CONFIG["openai-compatible"], {
      providerOptions: {
        reasoningEffort: "minimal",
      },
    })

    expect(result.providerOptions).toEqual({ reasoningEffort: "minimal" })
    expect(result.model).toEqual(DEFAULT_PROVIDER_CONFIG["openai-compatible"].model)
    expect(result.provider).toBe("openai-compatible")
  })

  it("merges provider headers and preserves the rest of the config", () => {
    const result = updateProviderConfig(DEFAULT_PROVIDER_CONFIG["openai-compatible"], {
      headers: {
        "X-Test": "1",
      },
    })

    expect(result.headers).toEqual({ "X-Test": "1" })
    expect(result.model).toEqual(DEFAULT_PROVIDER_CONFIG["openai-compatible"].model)
    expect(result.provider).toBe("openai-compatible")
  })

  it("rejects merged configs that no longer match the provider schema", () => {
    const invalidUpdates = {
      provider: "openai",
    } as unknown as PartialDeep<ProviderConfig>

    expect(() =>
      updateProviderConfig(DEFAULT_PROVIDER_CONFIG["openai-compatible"], invalidUpdates),
    ).toThrow(/Invalid/)
  })
})

describe("feature provider refs", () => {
  it("resolves persisted providers as local refs", () => {
    const store = createStore()

    expect(store.get(featureProviderRefAtom("pageTranslation"))).toMatchObject({
      kind: "local",
      id: DEFAULT_CONFIG.pageTranslation.providerId,
    })
  })
})
