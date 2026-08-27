import type { Config } from "@/types/config/config"
import { resolveProviderConfigOrNull } from "@/utils/constants/feature-providers"

/**
 * The only remaining provider (openai-compatible) supports translationOnly
 * mode, so every provider that can be configured supports it.
 */
export function providerSupportsTranslationOnlyMode(_provider: string): boolean {
  return true
}

/** Whether the page-translate feature's current provider allows entering translationOnly mode. */
export function canEnterTranslationOnlyMode(config: Config): boolean {
  const providerConfig = resolveProviderConfigOrNull(config, "pageTranslation")
  return providerConfig === null || providerSupportsTranslationOnlyMode(providerConfig.provider)
}
