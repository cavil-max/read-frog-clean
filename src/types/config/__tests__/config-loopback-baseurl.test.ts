import { describe, expect, it } from "vitest"
import { DEFAULT_CONFIG } from "@/utils/constants/config"
import { DEFAULT_PROVIDER_CONFIG } from "@/utils/constants/providers"
import { configSchema } from "../config"

function configWithOpenAICompatibleBaseURL(baseURL: string) {
  const localProvider = { ...DEFAULT_PROVIDER_CONFIG["openai-compatible"], baseURL }
  return {
    ...DEFAULT_CONFIG,
    providersConfig: [localProvider],
  }
}

describe("config openai-compatible baseURL loopback validation", () => {
  it("accepts a loopback baseURL", () => {
    const result = configSchema.safeParse(
      configWithOpenAICompatibleBaseURL("http://127.0.0.1:11434/v1"),
    )
    expect(result.success).toBe(true)
  })

  it("accepts an https loopback baseURL", () => {
    const result = configSchema.safeParse(
      configWithOpenAICompatibleBaseURL("https://localhost:8443/v1"),
    )
    expect(result.success).toBe(true)
  })

  it("rejects a public baseURL with an issue on baseURL", () => {
    const result = configSchema.safeParse(
      configWithOpenAICompatibleBaseURL("https://api.example.com/v1"),
    )
    expect(result.success).toBe(false)
    const baseURLIssues = result.success
      ? 0
      : result.error.issues.filter((issue) => issue.path.includes("baseURL")).length
    expect(baseURLIssues).toBeGreaterThan(0)
  })

  it("rejects a LAN baseURL", () => {
    const result = configSchema.safeParse(
      configWithOpenAICompatibleBaseURL("http://192.168.1.5:11434/v1"),
    )
    expect(result.success).toBe(false)
  })
})
