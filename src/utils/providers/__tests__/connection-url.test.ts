import { describe, expect, it } from "vitest"
import { DEFAULT_PROVIDER_CONFIG } from "@/utils/constants/providers"
import { getProviderConnectionURL } from "../connection-url"

describe("getProviderConnectionURL", () => {
  it("reads the Base URL from the openai-compatible config", () => {
    expect(getProviderConnectionURL(DEFAULT_PROVIDER_CONFIG["openai-compatible"])).toBe(
      "http://127.0.0.1:11434/v1",
    )
  })
})
