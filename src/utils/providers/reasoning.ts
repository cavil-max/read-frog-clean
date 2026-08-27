import type { AISDKReasoning, LLMProviderConfig } from "@/types/config/provider"

/**
 * Lift the top-level reasoning value out of a provider config.
 *
 * The only remaining provider (openai-compatible) has no top-level reasoning
 * field — reasoning is expressed through providerOptions — so there is never a
 * value to return. The helper is kept so call sites stay uniform.
 */
export function getTopLevelReasoning(
  _providerConfig: LLMProviderConfig,
): AISDKReasoning | undefined {
  return undefined
}
