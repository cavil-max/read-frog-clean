import type { OpenAICompatibleLLMProviderConfig } from "@/types/config/provider"
import { getProviderConnectionURL } from "./connection-url"

export function getProviderModelsURL(providerConfig: OpenAICompatibleLLMProviderConfig): string {
  const url = new URL(getProviderConnectionURL(providerConfig))
  url.pathname = `${url.pathname.replace(/\/+$/, "")}/models`
  url.hash = ""
  return url.toString()
}
