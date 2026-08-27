import { describe, expect, it } from "vitest"
import { DEFAULT_CONFIG } from "@/utils/constants/config"
import {
  canProviderRefGenerateText,
  checkProviderAvailability,
  getProviderCacheIdentity,
  resolvePageTranslationProvider,
  resolvePageTranslationProviderOrNull,
  serializeProviderRef,
} from "../provider-ref"

const LOCAL_PROVIDER = DEFAULT_CONFIG.providersConfig.find(
  (provider) => provider.id === DEFAULT_CONFIG.pageTranslation.providerId,
)!

describe("serializeProviderRef", () => {
  it("wraps a local provider config into a transportable ref", async () => {
    await expect(serializeProviderRef(LOCAL_PROVIDER)).resolves.toEqual({
      kind: "local",
      config: LOCAL_PROVIDER,
    })
  })
})

describe("resolvePageTranslationProvider", () => {
  it("resolves the configured page translation provider", () => {
    expect(resolvePageTranslationProvider(DEFAULT_CONFIG)).toEqual(LOCAL_PROVIDER)
  })

  it("returns null when the configured provider id is missing", () => {
    const config = structuredClone(DEFAULT_CONFIG)
    config.pageTranslation.providerId = "does-not-exist"
    expect(resolvePageTranslationProviderOrNull(config)).toBeNull()
  })
})

describe("getProviderCacheIdentity", () => {
  it("hashes the whole config, so a changed key invalidates the cache", async () => {
    const ref = await serializeProviderRef(LOCAL_PROVIDER)
    const changedRef = await serializeProviderRef({ ...LOCAL_PROVIDER, apiKey: "new-key" })

    expect(getProviderCacheIdentity(ref)).not.toBe(getProviderCacheIdentity(changedRef))
  })
})

describe("canProviderRefGenerateText", () => {
  it("accepts the local LLM provider", async () => {
    const ref = await serializeProviderRef(LOCAL_PROVIDER)
    expect(canProviderRefGenerateText(ref)).toBe(true)
  })
})

describe("checkProviderAvailability", () => {
  it("reports the local provider as available", async () => {
    const availability = await checkProviderAvailability(LOCAL_PROVIDER)
    expect(availability).toEqual({
      available: true,
      providerRef: { kind: "local", config: LOCAL_PROVIDER },
    })
  })
})
