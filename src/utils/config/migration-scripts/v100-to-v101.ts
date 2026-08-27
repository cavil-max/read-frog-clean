/**
 * Migration script from v100 to v101.
 *
 * Collapses the provider world to the single local `openai-compatible`
 * provider (local-only isolation, M4):
 * - `providersConfig` is filtered to keep only `provider === "openai-compatible"`
 *   entries;
 * - if no entry carries the canonical id `openai-compatible-default`, the
 *   loopback default is seeded;
 * - every feature/custom-action `providerId` that does not point at a kept
 *   provider is remapped to `openai-compatible-default`.
 *
 * Self-contained and immutable: uses only inline helpers and literal values,
 * so it never drifts with the application code it feeds.
 */

function isObject(value: any): value is Record<string, any> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

const OPENAI_COMPATIBLE_DEFAULT_ID = "openai-compatible-default"

const OPENAI_COMPATIBLE_DEFAULT_PROVIDER = {
  id: OPENAI_COMPATIBLE_DEFAULT_ID,
  name: "Custom Chat Complete",
  enabled: true,
  provider: "openai-compatible",
  baseURL: "http://127.0.0.1:11434/v1",
  model: {
    model: "use-custom-model",
    isCustomModel: true,
    customModel: null,
  },
}

function remapProviderId(providerId: unknown, keptIds: ReadonlySet<string>): string {
  return typeof providerId === "string" && keptIds.has(providerId)
    ? providerId
    : OPENAI_COMPATIBLE_DEFAULT_ID
}

function remapFeature(config: Record<string, any>, key: string, keptIds: ReadonlySet<string>) {
  const section = config[key]
  if (!isObject(section)) {
    return config
  }
  return {
    ...config,
    [key]: {
      ...section,
      providerId: remapProviderId(section.providerId, keptIds),
    },
  }
}

export function migrate(oldConfig: any): any {
  if (!isObject(oldConfig)) {
    return oldConfig
  }

  const providersConfig = Array.isArray(oldConfig.providersConfig)
    ? oldConfig.providersConfig.filter(
        (provider) => isObject(provider) && provider.provider === "openai-compatible",
      )
    : []

  const hasDefaultEntry = providersConfig.some(
    (provider) => provider.id === OPENAI_COMPATIBLE_DEFAULT_ID,
  )
  const nextProviders: Record<string, any>[] = hasDefaultEntry
    ? providersConfig
    : [OPENAI_COMPATIBLE_DEFAULT_PROVIDER, ...providersConfig]

  const keptIds = new Set(nextProviders.map((provider) => provider.id))

  const selectionToolbar = isObject(oldConfig.selectionToolbar) ? oldConfig.selectionToolbar : {}
  const builtInActions = isObject(selectionToolbar.builtInActions)
    ? selectionToolbar.builtInActions
    : {}
  const features = isObject(selectionToolbar.features) ? selectionToolbar.features : {}
  const dictionary = isObject(builtInActions.dictionary) ? builtInActions.dictionary : null
  const translate = isObject(features.translate) ? features.translate : null
  const noteSuggestion = isObject(selectionToolbar.noteSuggestion)
    ? selectionToolbar.noteSuggestion
    : null

  const customActions = Array.isArray(selectionToolbar.customActions)
    ? selectionToolbar.customActions.map((action) =>
        isObject(action)
          ? { ...action, providerId: remapProviderId(action.providerId, keptIds) }
          : action,
      )
    : selectionToolbar.customActions

  let nextConfig: Record<string, any> = {
    ...oldConfig,
    providersConfig: nextProviders,
    selectionToolbar: {
      ...selectionToolbar,
      builtInActions: dictionary
        ? {
            ...builtInActions,
            dictionary: {
              ...dictionary,
              providerId: remapProviderId(dictionary.providerId, keptIds),
            },
          }
        : builtInActions,
      features: translate
        ? {
            ...features,
            translate: { ...translate, providerId: remapProviderId(translate.providerId, keptIds) },
          }
        : features,
      ...(noteSuggestion
        ? {
            noteSuggestion: {
              ...noteSuggestion,
              providerId: remapProviderId(noteSuggestion.providerId, keptIds),
            },
          }
        : {}),
      customActions,
    },
  }

  nextConfig = remapFeature(nextConfig, "pageTranslation", keptIds)
  nextConfig = remapFeature(nextConfig, "videoSubtitles", keptIds)
  nextConfig = remapFeature(nextConfig, "inputTranslation", keptIds)
  nextConfig = remapFeature(nextConfig, "languageDetection", keptIds)

  return nextConfig
}
