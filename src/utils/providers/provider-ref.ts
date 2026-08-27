import type { Config } from "@/types/config/config"
import type { TranslateProviderConfig } from "@/types/config/provider"
import { isLLMProviderConfig } from "@/types/config/provider"
import { resolveProviderRefForCapability } from "./provider-registry"

/**
 * A resolved provider with the local wrapper stripped — the local config
 * itself. Every feature that serializes a ref sends this config.
 *
 * `TranslateProviderConfig` is the wider of the registry's two capability
 * predicates (`LLMProviderConfig` is a subset of it), so every feature that
 * serializes a ref fits here, including the LLM-only ones.
 */
export type UnwrappedProviderRef = TranslateProviderConfig

/**
 * A provider flattened for structured-clone transport to the background.
 * Local providers carry their whole config.
 */
export type SerializableProviderRef = { kind: "local"; config: TranslateProviderConfig }

export function resolvePageTranslationProvider(config: Config): UnwrappedProviderRef {
  const resolved = resolveProviderRefForCapability(
    "pageTranslation",
    config.providersConfig,
    config.pageTranslation.providerId,
  )
  if (!resolved) {
    throw new Error(`No page translation provider for id "${config.pageTranslation.providerId}"`)
  }
  return resolved.config
}

export function resolvePageTranslationProviderOrNull(config: Config): UnwrappedProviderRef | null {
  try {
    return resolvePageTranslationProvider(config)
  } catch {
    return null
  }
}

/**
 * Cache identity for a provider. Local providers hash their whole config, so a
 * changed key or baseURL invalidates the cache. One helper so every cache
 * (page, subtitles, summaries, segmentation) keys the same way.
 */
export function getProviderCacheIdentity(ref: SerializableProviderRef): string {
  return JSON.stringify(ref.config)
}

/**
 * Whether this ref can be prompted for free-form text.
 *
 * The only remaining provider is an LLM (openai-compatible), so any ref can
 * generate text; the guard is kept for type-level safety at the call sites.
 */
export function canProviderRefGenerateText(ref: SerializableProviderRef): boolean {
  return isLLMProviderConfig(ref.config)
}

export async function serializeProviderRef(
  provider: UnwrappedProviderRef,
): Promise<SerializableProviderRef> {
  return { kind: "local", config: provider }
}

export type ProviderAvailability =
  | { available: true; providerRef: SerializableProviderRef }
  | { available: false; message: string }

export async function checkProviderAvailability(
  provider: UnwrappedProviderRef,
): Promise<ProviderAvailability> {
  return { available: true, providerRef: await serializeProviderRef(provider) }
}
