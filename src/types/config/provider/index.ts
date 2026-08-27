import type {
  LLMProviderConfig,
  OpenAICompatibleLLMProviderConfig,
  ProviderConfig,
} from "./schemas"
import { isLLMProvider, isOpenAICompatibleLLMProvider, isTranslateProvider } from "./constants"

export * from "./constants"
export * from "./schemas"

export function isTranslateProviderConfig(config: ProviderConfig): config is LLMProviderConfig {
  return isTranslateProvider(config.provider)
}

export function isLLMProviderConfig(config: ProviderConfig): config is LLMProviderConfig {
  return isLLMProvider(config.provider)
}

export function isOpenAICompatibleLLMProviderConfig(
  config: ProviderConfig,
): config is OpenAICompatibleLLMProviderConfig {
  return isOpenAICompatibleLLMProvider(config.provider)
}
