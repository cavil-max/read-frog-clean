import type { Config } from "@/types/config/config"
import type { ProviderConfig } from "@/types/config/provider"
import { describe, expect, it } from "vitest"
import { DEFAULT_CONFIG } from "@/utils/constants/config"
import { buildFeatureProviderPatch } from "@/utils/constants/feature-providers"
import { getSelectableProvidersForCapability } from "@/utils/providers/provider-registry"
import {
  computeLanguageDetectionFallbackAfterDeletion,
  computeProviderFallbacksAfterDeletion,
  computeSelectionToolbarCustomActionFallbacksAfterDeletion,
  findFeatureMissingProvider,
  resolveLanguageDetectionConfigForModeChange,
} from "../helpers"

const LOCAL_PROVIDER_ID = "openai-compatible-default"

function getProviderById(id: string): ProviderConfig {
  const provider = DEFAULT_CONFIG.providersConfig.find((item) => item.id === id)
  if (!provider) throw new Error(`Provider "${id}" not found in DEFAULT_CONFIG.providersConfig`)
  return provider
}

describe("feature providers", () => {
  describe("buildFeatureProviderPatch", () => {
    it("builds patch for a single feature assignment", () => {
      const patch = buildFeatureProviderPatch({
        pageTranslation: "local-provider",
      })

      expect(patch).toEqual({
        pageTranslation: {
          providerId: "local-provider",
        },
      })
    })

    it("builds patch for the note suggestion feature", () => {
      const patch = buildFeatureProviderPatch({
        noteSuggestion: "local-provider",
      })

      expect(patch).toEqual({
        selectionToolbar: {
          noteSuggestion: {
            providerId: "local-provider",
          },
        },
      })
    })

    it("builds patch for multiple feature assignments", () => {
      const patch = buildFeatureProviderPatch({
        pageTranslation: "local-one",
        selectionTranslation: "local-two",
      })

      expect(patch).toEqual({
        pageTranslation: {
          providerId: "local-one",
        },
        selectionToolbar: {
          features: {
            translate: {
              providerId: "local-two",
            },
          },
        },
      })
    })
  })

  describe("getSelectableProvidersForCapability", () => {
    it("returns the enabled openai-compatible providers that match the capability", () => {
      const providers = getSelectableProvidersForCapability("customAction", [
        getProviderById(LOCAL_PROVIDER_ID),
        { ...getProviderById(LOCAL_PROVIDER_ID), id: "disabled-provider", enabled: false },
      ])

      expect(providers).toEqual([getProviderById(LOCAL_PROVIDER_ID)])
    })

    it("returns an empty list when no provider matches the capability", () => {
      expect(getSelectableProvidersForCapability("customAction", [])).toEqual([])
    })
  })

  describe("computeProviderFallbacksAfterDeletion", () => {
    it("returns fallback assignments for every affected feature when a candidate exists", () => {
      const config = {
        ...DEFAULT_CONFIG,
        pageTranslation: {
          ...DEFAULT_CONFIG.pageTranslation,
          providerId: "deleted-provider",
        },
        videoSubtitles: {
          ...DEFAULT_CONFIG.videoSubtitles,
          providerId: "deleted-provider",
        },
        selectionToolbar: {
          ...DEFAULT_CONFIG.selectionToolbar,
          features: {
            ...DEFAULT_CONFIG.selectionToolbar.features,
            translate: { enabled: true, providerId: "deleted-provider", shortcut: "Alt+T" },
          },
        },
        inputTranslation: {
          ...DEFAULT_CONFIG.inputTranslation,
          providerId: "deleted-provider",
        },
      }

      const remainingProviders = [getProviderById(LOCAL_PROVIDER_ID)]

      const fallbacks = computeProviderFallbacksAfterDeletion(
        "deleted-provider",
        config,
        remainingProviders,
      )

      expect(fallbacks).toEqual({
        pageTranslation: LOCAL_PROVIDER_ID,
        videoSubtitles: LOCAL_PROVIDER_ID,
        selectionTranslation: LOCAL_PROVIDER_ID,
        inputTranslation: LOCAL_PROVIDER_ID,
      })
    })

    it("does not emit a fallback when no usable provider remains", () => {
      const config = {
        ...DEFAULT_CONFIG,
        pageTranslation: {
          ...DEFAULT_CONFIG.pageTranslation,
          providerId: "deleted-provider",
        },
      }

      const fallbacks = computeProviderFallbacksAfterDeletion("deleted-provider", config, [])

      expect(fallbacks).toEqual({})
    })

    it("skips disabled local providers when choosing a fallback", () => {
      const config = {
        ...DEFAULT_CONFIG,
        pageTranslation: {
          ...DEFAULT_CONFIG.pageTranslation,
          providerId: "deleted-provider",
        },
      }

      const remainingProviders = [
        {
          ...getProviderById(LOCAL_PROVIDER_ID),
          enabled: false,
        },
      ]

      const fallbacks = computeProviderFallbacksAfterDeletion(
        "deleted-provider",
        config,
        remainingProviders,
      )

      expect(fallbacks).toEqual({})
    })
  })

  describe("findFeatureMissingProvider", () => {
    it("returns the first feature with no usable provider when the list is empty", () => {
      expect(findFeatureMissingProvider([])).toBe("pageTranslation")
    })

    it("returns null when all features have at least one compatible provider", () => {
      const remainingProviders = [getProviderById(LOCAL_PROVIDER_ID)]

      expect(findFeatureMissingProvider(remainingProviders)).toBeNull()
    })

    it("reports a feature missing when every local provider is disabled", () => {
      const remainingProviders = [
        {
          ...getProviderById(LOCAL_PROVIDER_ID),
          enabled: false,
        },
      ]

      expect(findFeatureMissingProvider(remainingProviders)).toBe("pageTranslation")
    })

    it("returns null for llm language detection when a local llm provider remains", () => {
      const config = {
        ...DEFAULT_CONFIG,
        languageDetection: {
          mode: "llm" as const,
          providerId: "deleted-provider",
        },
      }

      // The same openai-compatible provider covers language detection, so a
      // usable local provider also satisfies the llm language detection slot.
      expect(findFeatureMissingProvider([getProviderById(LOCAL_PROVIDER_ID)], config)).toBeNull()
    })
  })

  describe("computeSelectionToolbarCustomActionFallbacksAfterDeletion", () => {
    it("reassigns affected custom actions to the first enabled llm provider", () => {
      const config = {
        ...DEFAULT_CONFIG,
        selectionToolbar: {
          ...DEFAULT_CONFIG.selectionToolbar,
          customActions: [
            {
              id: "action-a",
              name: "Action A",
              enabled: true,
              icon: "tabler:sparkles",
              providerId: "deleted-provider",
              systemPrompt: "",
              prompt: "{{selection}}",
              outputSchema: [
                {
                  id: "field-a",
                  name: "summary",
                  type: "string" as const,
                  description: "",
                  speaking: false,
                },
              ],
            },
          ],
        },
      }

      const remainingProviders = [
        {
          ...getProviderById(LOCAL_PROVIDER_ID),
          enabled: false,
        },
        { ...getProviderById(LOCAL_PROVIDER_ID), id: "fallback-provider" },
      ]

      const result = computeSelectionToolbarCustomActionFallbacksAfterDeletion(
        "deleted-provider",
        config,
        remainingProviders,
      )

      expect(result?.customActions).toEqual([
        expect.objectContaining({
          id: "action-a",
          providerId: "fallback-provider",
        }),
      ])
    })

    it("returns null when no action references the deleted provider", () => {
      const result = computeSelectionToolbarCustomActionFallbacksAfterDeletion(
        "deleted-provider",
        DEFAULT_CONFIG,
        [getProviderById(LOCAL_PROVIDER_ID)],
      )

      expect(result).toBeNull()
    })

    it("returns null when no usable fallback provider remains", () => {
      const config = {
        ...DEFAULT_CONFIG,
        selectionToolbar: {
          ...DEFAULT_CONFIG.selectionToolbar,
          customActions: [
            {
              id: "action-a",
              name: "Action A",
              enabled: true,
              icon: "tabler:sparkles",
              providerId: "deleted-provider",
              systemPrompt: "",
              prompt: "{{selection}}",
              outputSchema: [
                {
                  id: "field-a",
                  name: "summary",
                  type: "string" as const,
                  description: "",
                  speaking: false,
                },
              ],
            },
          ],
        },
      }

      const result = computeSelectionToolbarCustomActionFallbacksAfterDeletion(
        "deleted-provider",
        config,
        [],
      )

      expect(result).toBeNull()
    })
  })

  describe("resolveLanguageDetectionConfigForModeChange", () => {
    it("assigns the first enabled llm provider when switching from basic to llm", () => {
      const result = resolveLanguageDetectionConfigForModeChange(
        DEFAULT_CONFIG.languageDetection,
        "llm",
        DEFAULT_CONFIG.providersConfig,
      )

      expect(result).toEqual({
        mode: "llm",
        providerId: LOCAL_PROVIDER_ID,
      })
    })

    it("keeps the current provider when it is already an enabled llm provider", () => {
      const result = resolveLanguageDetectionConfigForModeChange(
        {
          mode: "basic",
          providerId: LOCAL_PROVIDER_ID,
        },
        "llm",
        DEFAULT_CONFIG.providersConfig,
      )

      expect(result).toEqual({
        mode: "llm",
        providerId: LOCAL_PROVIDER_ID,
      })
    })

    it("returns null when no enabled local llm provider remains", () => {
      const result = resolveLanguageDetectionConfigForModeChange(
        DEFAULT_CONFIG.languageDetection,
        "llm",
        [
          {
            ...getProviderById(LOCAL_PROVIDER_ID),
            enabled: false,
          },
        ],
      )

      expect(result).toBeNull()
    })
  })

  describe("computeLanguageDetectionFallbackAfterDeletion", () => {
    it("reassigns language detection to the first enabled llm provider", () => {
      const config: Config = {
        ...DEFAULT_CONFIG,
        languageDetection: {
          mode: "llm",
          providerId: "deleted-provider",
        },
      }

      const result = computeLanguageDetectionFallbackAfterDeletion("deleted-provider", config, [
        {
          ...getProviderById(LOCAL_PROVIDER_ID),
          enabled: false,
        },
        { ...getProviderById(LOCAL_PROVIDER_ID), id: "fallback-provider" },
      ])

      expect(result).toBe("fallback-provider")
    })

    it("returns undefined when no usable provider remains", () => {
      const config: Config = {
        ...DEFAULT_CONFIG,
        languageDetection: {
          mode: "llm",
          providerId: "deleted-provider",
        },
      }

      const result = computeLanguageDetectionFallbackAfterDeletion("deleted-provider", config, [])

      expect(result).toBeUndefined()
    })
  })
})
