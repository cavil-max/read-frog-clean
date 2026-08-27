import { describe, expect, it } from "vitest"
import {
  API_PROVIDER_TYPES,
  CUSTOM_MODEL_ONLY_PROVIDER_TYPES,
  LLM_PROVIDER_TYPES,
  OPENAI_COMPATIBLE_LLM_PROVIDER_TYPES,
  PROTOCOL_COMPATIBLE_LLM_PROVIDER_TYPES,
  TRANSLATE_PROVIDER_TYPES,
  apiProviderConfigItemSchema,
  providersConfigSchema,
} from "@/types/config/provider"
import {
  DEFAULT_PROVIDER_CONFIG,
  DEFAULT_PROVIDER_CONFIG_LIST,
  PROVIDER_ITEMS,
  PROVIDER_URL_PLACEHOLDERS,
} from "../providers"

describe("provider constants (local-only)", () => {
  it("keeps only the openai-compatible provider in every type taxonomy", () => {
    expect(LLM_PROVIDER_TYPES).toEqual(["openai-compatible"])
    expect(TRANSLATE_PROVIDER_TYPES).toEqual(["openai-compatible"])
    expect(API_PROVIDER_TYPES).toEqual(["openai-compatible"])
    expect(OPENAI_COMPATIBLE_LLM_PROVIDER_TYPES).toEqual(["openai-compatible"])
    expect(PROTOCOL_COMPATIBLE_LLM_PROVIDER_TYPES).toEqual(["openai-compatible"])
    expect(CUSTOM_MODEL_ONLY_PROVIDER_TYPES).toEqual(["openai-compatible"])
  })

  it("addresses only the local provider item, with the local SVG logo", () => {
    expect(Object.keys(PROVIDER_ITEMS)).toEqual(["openai-compatible"])
    expect(PROVIDER_ITEMS["openai-compatible"].logo("light")).toContain("custom-provider.svg")
    expect(PROVIDER_ITEMS["openai-compatible"].logo("dark")).toContain("custom-provider.svg")
  })

  it("seeds exactly one default provider: the loopback openai-compatible", () => {
    expect(Object.keys(DEFAULT_PROVIDER_CONFIG)).toEqual(["openai-compatible"])
    expect(DEFAULT_PROVIDER_CONFIG_LIST).toHaveLength(1)
    expect(DEFAULT_PROVIDER_CONFIG_LIST[0]).toEqual(
      expect.objectContaining({
        id: "openai-compatible-default",
        provider: "openai-compatible",
        baseURL: "http://127.0.0.1:11434/v1",
      }),
    )
    expect(apiProviderConfigItemSchema.parse(DEFAULT_PROVIDER_CONFIG["openai-compatible"])).toEqual(
      DEFAULT_PROVIDER_CONFIG["openai-compatible"],
    )
  })

  it("exposes only the loopback placeholder URL", () => {
    expect(PROVIDER_URL_PLACEHOLDERS).toEqual({
      "openai-compatible": "http://127.0.0.1:11434/v1",
    })
  })

  it("keeps the saved openai-compatible id and name unchanged", () => {
    const existingConfig = {
      ...DEFAULT_PROVIDER_CONFIG["openai-compatible"],
      id: "openai-compatible-default",
      name: "Custom Provider",
    }

    expect(providersConfigSchema.parse([existingConfig])).toEqual([existingConfig])
  })

  it("rejects a non-openai-compatible provider when parsed by the schema", () => {
    expect(() =>
      apiProviderConfigItemSchema.parse({
        id: "openai-default",
        name: "OpenAI",
        enabled: true,
        provider: "openai",
        model: DEFAULT_PROVIDER_CONFIG["openai-compatible"].model,
      }),
    ).toThrow(/Invalid discriminator value/)
  })
})
