import type { ProviderConfig } from "@/types/config/provider"

/**
 * The only remaining provider (openai-compatible) returns plain text, so there
 * is nothing to normalize. Kept so call sites stay uniform.
 */
export function normalizeTranslationOutput(
  _providerConfig: Pick<ProviderConfig, "provider">,
  text: string,
): string {
  return text
}
