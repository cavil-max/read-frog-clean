import { describe, expect, it } from "vitest"
import { createDefaultDictionaryAction, DEFAULT_CONFIG } from "@/utils/constants/config"
import { configSchema } from "../config"

function getIssuePaths(input: unknown) {
  const result = configSchema.safeParse(input)
  if (result.success) {
    return []
  }

  return result.error.issues.map((issue) => issue.path.join("."))
}

describe("config provider enabled validation (local-only)", () => {
  it("defaults every feature to the openai-compatible provider", () => {
    expect(DEFAULT_CONFIG.pageTranslation.providerId).toBe("openai-compatible-default")
    expect(DEFAULT_CONFIG.videoSubtitles.providerId).toBe("openai-compatible-default")
    expect(DEFAULT_CONFIG.inputTranslation.providerId).toBe("openai-compatible-default")
    expect(DEFAULT_CONFIG.selectionToolbar.features.translate.providerId).toBe(
      "openai-compatible-default",
    )
    expect(DEFAULT_CONFIG.selectionToolbar.noteSuggestion.providerId).toBe(
      "openai-compatible-default",
    )
    expect(DEFAULT_CONFIG.selectionToolbar.builtInActions.dictionary.providerId).toBe(
      "openai-compatible-default",
    )
    // Language detection defaults to basic mode, which carries no provider id.
    expect(DEFAULT_CONFIG.languageDetection.mode).toBe("basic")
    expect(configSchema.safeParse(DEFAULT_CONFIG).success).toBe(true)
  })

  it("fails when a built-in feature uses a disabled provider", () => {
    const providersConfig = DEFAULT_CONFIG.providersConfig.map((provider) => {
      if (provider.id === "openai-compatible-default") {
        return { ...provider, enabled: false }
      }
      return provider
    })

    const issuePaths = getIssuePaths({
      ...DEFAULT_CONFIG,
      providersConfig,
    })

    expect(issuePaths).toContain("pageTranslation.providerId")
  })

  it("fails when a custom action uses a disabled provider", () => {
    const action = createDefaultDictionaryAction()
    if (!action) {
      throw new Error("Dictionary definition missing")
    }
    const providersConfig = DEFAULT_CONFIG.providersConfig.map((provider) =>
      provider.id === "openai-compatible-default" ? { ...provider, enabled: false } : provider,
    )

    const issuePaths = getIssuePaths({
      ...DEFAULT_CONFIG,
      providersConfig,
      selectionToolbar: {
        ...DEFAULT_CONFIG.selectionToolbar,
        customActions: [
          { ...action, id: "custom-action", providerId: "openai-compatible-default" },
        ],
      },
    })

    expect(issuePaths).toContain("selectionToolbar.customActions.0.providerId")
  })

  it("fails when the built-in Dictionary uses a disabled provider", () => {
    const providersConfig = DEFAULT_CONFIG.providersConfig.map((provider) =>
      provider.id === "openai-compatible-default" ? { ...provider, enabled: false } : provider,
    )
    const issuePaths = getIssuePaths({
      ...DEFAULT_CONFIG,
      providersConfig,
      selectionToolbar: {
        ...DEFAULT_CONFIG.selectionToolbar,
        builtInActions: {
          dictionary: {
            ...DEFAULT_CONFIG.selectionToolbar.builtInActions.dictionary,
            providerId: "openai-compatible-default",
          },
        },
      },
    })

    expect(issuePaths).toContain("selectionToolbar.builtInActions.dictionary.providerId")
  })

  it("rejects an unknown provider for selection toolbar translation", () => {
    const issuePaths = getIssuePaths({
      ...DEFAULT_CONFIG,
      selectionToolbar: {
        ...DEFAULT_CONFIG.selectionToolbar,
        features: {
          ...DEFAULT_CONFIG.selectionToolbar.features,
          translate: {
            ...DEFAULT_CONFIG.selectionToolbar.features.translate,
            providerId: "nonexistent-provider",
          },
        },
      },
    })

    expect(issuePaths).toContain("selectionToolbar.features.translate.providerId")
  })

  it("rejects a legacy cloud provider id that is no longer in the config", () => {
    const issuePaths = getIssuePaths({
      ...DEFAULT_CONFIG,
      pageTranslation: {
        ...DEFAULT_CONFIG.pageTranslation,
        providerId: "google-translate-default",
      },
    })

    expect(issuePaths).toContain("pageTranslation.providerId")
  })
})
