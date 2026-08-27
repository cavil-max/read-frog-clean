import type { SerializableProviderRef } from "@/utils/providers/provider-ref"

export interface BackgroundGenerateTextPayload {
  providerRef: SerializableProviderRef
  instructions: string
  prompt: string
  /** Local providers only; hosted retries are the caller's business. */
  maxRetries?: number
}

export interface BackgroundGenerateTextResponse {
  text: string
}
