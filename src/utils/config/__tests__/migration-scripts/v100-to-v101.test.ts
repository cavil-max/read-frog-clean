import { describe, expect, it } from "vitest"
import { migrate } from "../../migration-scripts/v100-to-v101"

function legacyConfig(): any {
  return {
    providersConfig: [
      {
        id: "openai-default",
        name: "OpenAI",
        enabled: true,
        provider: "openai",
        baseURL: "https://api.openai.com/v1",
        model: { model: "gpt-4o", isCustomModel: false, customModel: null },
      },
      {
        id: "microsoft-translate-default",
        enabled: true,
        provider: "microsoft-translate",
      },
      {
        id: "my-local",
        name: "Local",
        enabled: true,
        provider: "openai-compatible",
        baseURL: "http://127.0.0.1:11434/v1",
        model: { model: "use-custom-model", isCustomModel: true, customModel: "llama3" },
      },
    ],
    pageTranslation: { providerId: "openai-default" },
    videoSubtitles: { providerId: "microsoft-translate-default" },
    inputTranslation: { providerId: "microsoft-translate-default" },
    languageDetection: { mode: "basic", providerId: "openai-default" },
    selectionToolbar: {
      features: { translate: { providerId: "my-local" } },
      noteSuggestion: { providerId: "openai-default", enabled: true },
      builtInActions: {
        dictionary: { enabled: true, providerId: "microsoft-translate-default" },
      },
      customActions: [
        { id: "a", providerId: "openai-default" },
        { id: "b", providerId: "my-local" },
      ],
    },
  }
}

describe("v100 to v101 migration (local-only provider collapse)", () => {
  it("keeps only openai-compatible providers and remaps feature provider ids", () => {
    const migrated = migrate(legacyConfig())

    expect(migrated.providersConfig).toEqual([
      {
        id: "openai-compatible-default",
        name: "Custom Chat Complete",
        enabled: true,
        provider: "openai-compatible",
        baseURL: "http://127.0.0.1:11434/v1",
        model: { model: "use-custom-model", isCustomModel: true, customModel: null },
      },
      {
        id: "my-local",
        name: "Local",
        enabled: true,
        provider: "openai-compatible",
        baseURL: "http://127.0.0.1:11434/v1",
        model: { model: "use-custom-model", isCustomModel: true, customModel: "llama3" },
      },
    ])

    // Removed providers are remapped; the kept local id survives.
    expect(migrated.pageTranslation.providerId).toBe("openai-compatible-default")
    expect(migrated.videoSubtitles.providerId).toBe("openai-compatible-default")
    expect(migrated.inputTranslation.providerId).toBe("openai-compatible-default")
    expect(migrated.languageDetection.providerId).toBe("openai-compatible-default")
    expect(migrated.selectionToolbar.features.translate.providerId).toBe("my-local")
    expect(migrated.selectionToolbar.noteSuggestion.providerId).toBe("openai-compatible-default")
    expect(migrated.selectionToolbar.builtInActions.dictionary.providerId).toBe(
      "openai-compatible-default",
    )
    expect(migrated.selectionToolbar.customActions[0].providerId).toBe("openai-compatible-default")
    expect(migrated.selectionToolbar.customActions[1].providerId).toBe("my-local")
  })

  it("seeds the loopback default provider when no openai-compatible entry remains", () => {
    const config = legacyConfig()
    config.providersConfig = [
      { id: "microsoft-translate-default", enabled: true, provider: "microsoft-translate" },
    ]
    config.selectionToolbar.features.translate.providerId = "microsoft-translate-default"

    const migrated = migrate(config)

    expect(migrated.providersConfig).toEqual([
      {
        id: "openai-compatible-default",
        name: "Custom Chat Complete",
        enabled: true,
        provider: "openai-compatible",
        baseURL: "http://127.0.0.1:11434/v1",
        model: { model: "use-custom-model", isCustomModel: true, customModel: null },
      },
    ])
    expect(migrated.pageTranslation.providerId).toBe("openai-compatible-default")
    expect(migrated.selectionToolbar.features.translate.providerId).toBe(
      "openai-compatible-default",
    )
  })

  it("leaves a non-object config untouched", () => {
    expect(migrate(null)).toBeNull()
  })
})
