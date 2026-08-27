import type { OpenAICompatibleLLMProviderConfig } from "@/types/config/provider"

/**
 * Return the configured endpoint used to connect to an API provider.
 *
 * The only remaining provider (openai-compatible) always connects to its
 * configured baseURL.
 */
export function getProviderConnectionURL(
  providerConfig: OpenAICompatibleLLMProviderConfig,
): string {
  return providerConfig.baseURL
}
