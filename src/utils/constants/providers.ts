import type {
  AllProviderTypes,
  APIProviderTypes,
  CustomModelOnlyProviderTypes,
  LLMProviderModels,
  ProviderConfig,
  ProvidersConfig,
  ProviderSponsorConfig,
} from "@/types/config/provider"
import type { Theme } from "@/types/config/theme"
import { camelCase } from "case-anything"
import customProviderLogo from "@/assets/providers/custom-provider.svg?url&no-inline"
import { API_PROVIDER_TYPES } from "@/types/config/provider"
import { pick } from "@/types/utils"
import { i18n } from "@/utils/i18n"

export const DEFAULT_LLM_PROVIDER_MODELS: LLMProviderModels = {
  "openai-compatible": {
    model: "use-custom-model",
    isCustomModel: true,
    customModel: null,
  },
}

export const PROVIDER_ITEMS: Record<
  AllProviderTypes,
  {
    logo: (theme: Theme) => string
    name: string
    website: string
    sponsor?: ProviderSponsorConfig
    /**
     * Where someone signs up for or copies this provider's key. Only providers that set it get
     * the "Get API key" button next to the API key field — absent means no button.
     */
    apiKeyUrl?: string
  }
> = {
  "openai-compatible": {
    logo: () => customProviderLogo,
    name: "Local Model",
    website: "",
  },
}

export const DEFAULT_PROVIDER_CONFIG = {
  "openai-compatible": {
    id: "openai-compatible-default",
    name: PROVIDER_ITEMS["openai-compatible"].name,
    enabled: true,
    provider: "openai-compatible",
    baseURL: "http://127.0.0.1:11434/v1",
    model: DEFAULT_LLM_PROVIDER_MODELS["openai-compatible"],
  },
} as const satisfies Record<AllProviderTypes, ProviderConfig>

/**
 * Headers a provider is always called with. The only remaining provider has no
 * forced headers; every header the user configures is their own.
 */
export const FORCED_PROVIDER_HEADERS: Partial<Record<APIProviderTypes, Record<string, string>>> = {}

export const PROVIDER_URL_PLACEHOLDERS: Partial<Record<APIProviderTypes, string>> = {
  "openai-compatible": DEFAULT_PROVIDER_CONFIG["openai-compatible"].baseURL,
}

export const DEFAULT_PROVIDER_CONFIG_LIST: ProvidersConfig = [
  DEFAULT_PROVIDER_CONFIG["openai-compatible"],
]

/** Resolve a provider's default description in the active interface language. */
export function getDefaultProviderDescription(providerType: APIProviderTypes): string | undefined {
  const descriptionKey = camelCase(providerType)
  const description = i18n.t(
    `options.apiProviders.providers.description.${descriptionKey}` as never,
  )
  return description || undefined
}

/**
 * Build providers for a fresh config after i18n has initialized, so descriptions are
 * persisted in the same interface language as providers created from the options page.
 */
export function buildDefaultProviderConfigList(): ProvidersConfig {
  return structuredClone(DEFAULT_PROVIDER_CONFIG_LIST).map((providerConfig) => {
    const description = getDefaultProviderDescription(providerConfig.provider)
    return description ? { ...providerConfig, description } : providerConfig
  })
}

export const API_PROVIDER_ITEMS = pick(PROVIDER_ITEMS, API_PROVIDER_TYPES)

const PROVIDER_NAME_I18N_KEYS = {
  "openai-compatible": "options.apiProviders.providers.name.customChatComplete",
} as const satisfies Record<CustomModelOnlyProviderTypes, string>

// All remaining providers take a custom model, so the name always comes from
// the i18n key (the marker-model label is the provider's display name).
export function getProviderItemName(providerType: APIProviderTypes): string {
  return i18n.t(PROVIDER_NAME_I18N_KEYS[providerType]) || PROVIDER_ITEMS[providerType].name
}
