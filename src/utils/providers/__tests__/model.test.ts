import { beforeEach, describe, expect, it, vi } from "vitest"
import { storage } from "#imports"

let getStorageItemMock: ReturnType<typeof vi.fn>

const { openAICompatibleLanguageModelMock, createOpenAICompatibleMock } = vi.hoisted(() => {
  const innerOpenAICompatibleLanguageModelMock = vi.fn<(...args: any[]) => any>()
  const innerCreateOpenAICompatibleMock = vi.fn<(...args: any[]) => any>(
    (_options?: Record<string, unknown>) => ({
      languageModel: innerOpenAICompatibleLanguageModelMock,
    }),
  )

  return {
    openAICompatibleLanguageModelMock: innerOpenAICompatibleLanguageModelMock,
    createOpenAICompatibleMock: innerCreateOpenAICompatibleMock,
  }
})

vi.mock("@ai-sdk/openai-compatible", () => ({
  createOpenAICompatible: createOpenAICompatibleMock,
}))

function createOpenAICompatibleProviderConfig(overrides: Record<string, unknown> = {}) {
  return {
    id: "openai-compatible-default",
    name: "Local Model",
    enabled: true,
    provider: "openai-compatible",
    baseURL: "http://127.0.0.1:11434/v1",
    apiKey: "test-key",
    model: {
      model: "use-custom-model",
      isCustomModel: true,
      customModel: "local-model",
    },
    ...overrides,
  }
}

describe("getModelById", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    openAICompatibleLanguageModelMock.mockReturnValue("custom-model")
    getStorageItemMock = vi.fn<(...args: any[]) => any>()
    ;(storage.getItem as unknown as ReturnType<typeof vi.fn>) = getStorageItemMock
  })

  it("builds the model from the loopback openai-compatible config", async () => {
    getStorageItemMock.mockResolvedValue({
      providersConfig: [createOpenAICompatibleProviderConfig()],
    })

    const { getModelById } = await import("../model")
    const result = await getModelById("openai-compatible-default")

    expect(result).toBe("custom-model")
    expect(createOpenAICompatibleMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "openai-compatible",
        baseURL: "http://127.0.0.1:11434/v1",
        apiKey: "test-key",
        supportsStructuredOutputs: true,
      }),
    )
    expect(createOpenAICompatibleMock.mock.calls[0]?.[0]).not.toHaveProperty("url")
    expect(openAICompatibleLanguageModelMock).toHaveBeenCalledWith("local-model")
  })

  it("omits the apiKey when the local endpoint needs none", async () => {
    getStorageItemMock.mockResolvedValue({
      providersConfig: [createOpenAICompatibleProviderConfig({ apiKey: undefined })],
    })

    const { getModelById } = await import("../model")
    await getModelById("openai-compatible-default")

    expect(createOpenAICompatibleMock).toHaveBeenCalledWith(
      expect.objectContaining({
        baseURL: "http://127.0.0.1:11434/v1",
      }),
    )
    expect(createOpenAICompatibleMock.mock.calls[0]?.[0]).not.toHaveProperty("apiKey")
  })

  it("passes the configured headers to the local provider", async () => {
    getStorageItemMock.mockResolvedValue({
      providersConfig: [
        createOpenAICompatibleProviderConfig({
          headers: {
            "HTTP-Referer": "http://127.0.0.1:11434",
            "X-Title": "Read Frog",
          },
        }),
      ],
    })

    const { getModelById } = await import("../model")
    await getModelById("openai-compatible-default")

    expect(createOpenAICompatibleMock).toHaveBeenCalledWith(
      expect.objectContaining({
        headers: {
          "HTTP-Referer": "http://127.0.0.1:11434",
          "X-Title": "Read Frog",
        },
      }),
    )
  })

  it("throws when the provider id does not exist in config", async () => {
    getStorageItemMock.mockResolvedValue({ providersConfig: [] })

    const { getModelById } = await import("../model")
    await expect(getModelById("openai-default")).rejects.toThrow(/not found/)
  })
})
