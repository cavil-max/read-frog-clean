import type { Config } from "@/types/config/config"
import type { APIProviderConfig } from "@/types/config/provider"
import { describe, expect, it, vi } from "vitest"
import { initI18n } from "@/utils/i18n"
import { addProvider, duplicateProvider } from "../utils"

type OpenAICompatibleProviderConfig = Extract<APIProviderConfig, { provider: "openai-compatible" }>

describe("api provider utils", () => {
  it("adds the OpenAI-compatible provider with its localized default description", async () => {
    await initI18n("en")
    let updatedProviders: Config["providersConfig"] | undefined
    const setProvidersConfig = vi.fn<(...args: any[]) => any>(async (config) => {
      updatedProviders = config as Config["providersConfig"]
    })

    await addProvider("openai-compatible", [], setProvidersConfig)

    expect(updatedProviders?.[0]).toEqual(
      expect.objectContaining({
        provider: "openai-compatible",
        name: "options.apiProviders.providers.name.customChatComplete",
        description: "options.apiProviders.providers.description.openaiCompatible",
      }),
    )
  })

  it("adds a second openai-compatible provider without changing an existing custom provider name", async () => {
    await initI18n("en")
    const existingProvider: OpenAICompatibleProviderConfig = {
      id: "legacy-custom-provider",
      name: "My Custom Provider",
      enabled: true,
      provider: "openai-compatible",
      baseURL: "https://example.com/v1",
      model: {
        model: "use-custom-model",
        isCustomModel: true,
        customModel: "legacy-model",
      },
    }
    let updatedProviders: Config["providersConfig"] | undefined
    const setProvidersConfig = vi.fn<(...args: any[]) => any>(async (config) => {
      updatedProviders = config as Config["providersConfig"]
    })

    await addProvider("openai-compatible", [existingProvider], setProvidersConfig)

    expect(updatedProviders?.[0]?.name).toBe("My Custom Provider")
    expect(updatedProviders?.[1]).toEqual(
      expect.objectContaining({
        provider: "openai-compatible",
        name: "options.apiProviders.providers.name.customChatComplete",
      }),
    )
  })

  it("duplicates an existing provider config with a fresh id and unique name", async () => {
    const sourceProvider: OpenAICompatibleProviderConfig = {
      id: "local-original",
      name: "Local Model",
      description: "shared credentials",
      enabled: true,
      provider: "openai-compatible",
      apiKey: "[REDACTED]",
      baseURL: "http://127.0.0.1:11434/v1",
      temperature: 0.3,
      providerOptions: { extraBody: { enable_thinking: false } },
      headers: { "x-test": "enabled" },
      model: {
        model: "use-custom-model",
        isCustomModel: true,
        customModel: "qwen3-max",
      },
    }
    const existingCopy: OpenAICompatibleProviderConfig = {
      ...sourceProvider,
      id: "local-copy",
      name: "Local Model 1",
    }
    const providersConfig = [sourceProvider, existingCopy] as Config["providersConfig"]
    let updatedProviders: Config["providersConfig"] | undefined
    const setProvidersConfig = vi.fn<(...args: any[]) => any>(
      async (config: Partial<Config["providersConfig"]>) => {
        updatedProviders = config as Config["providersConfig"]
      },
    )
    const setSelectedProviderId = vi.fn<(...args: any[]) => any>()

    const newProviderId = await duplicateProvider(
      sourceProvider,
      providersConfig,
      setProvidersConfig,
      setSelectedProviderId,
    )

    expect(newProviderId).not.toBe(sourceProvider.id)
    expect(setProvidersConfig).toHaveBeenCalledOnce()
    expect(updatedProviders).toHaveLength(3)

    const duplicatedProvider = updatedProviders?.[2] as OpenAICompatibleProviderConfig
    expect(duplicatedProvider).toEqual({
      ...sourceProvider,
      id: newProviderId,
      name: "Local Model 2",
    })
    expect(duplicatedProvider).not.toBe(sourceProvider)
    expect(duplicatedProvider.model).not.toBe(sourceProvider.model)
    expect(duplicatedProvider.providerOptions).not.toBe(sourceProvider.providerOptions)
    expect(duplicatedProvider.headers).not.toBe(sourceProvider.headers)
    expect(setSelectedProviderId).toHaveBeenCalledWith(newProviderId)
  })
})
