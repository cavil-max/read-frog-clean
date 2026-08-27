import { describe, expect, it } from "vitest"
import {
  getProviderOptions,
  getProviderOptionsWithOverride,
  getRecommendedProviderOptionsMatch,
} from "../../providers/options"

describe("getProviderOptions", () => {
  describe("model pattern matching", () => {
    it("should return options for gemini models", () => {
      const options = getProviderOptions("gemini-2.5-pro", "openai-compatible")
      expect(options["openai-compatible"]).toBeDefined()
      expect(options["openai-compatible"]?.thinkingConfig).toMatchObject({
        thinkingBudget: 0,
        includeThoughts: false,
      })

      const mixedCaseOptions = getProviderOptions("Gemini-2.5-Pro", "openai-compatible")
      expect(mixedCaseOptions["openai-compatible"]?.thinkingConfig).toMatchObject({
        thinkingBudget: 0,
        includeThoughts: false,
      })
    })

    it("should handle thinking models correctly", () => {
      const thinkingOptions = getProviderOptions("gemini-2.5-pro", "openai-compatible")
      expect(thinkingOptions["openai-compatible"]?.thinkingConfig).toMatchObject({
        thinkingBudget: 0,
      })

      const nonThinkingOptions = getProviderOptions("gemini-2.5-flash", "openai-compatible")
      expect(nonThinkingOptions["openai-compatible"]?.thinkingConfig).toMatchObject({
        thinkingBudget: 0,
      })

      const thinkingLevelFlashOptions = getProviderOptions(
        "gemini-3-flash-preview",
        "openai-compatible",
      )
      expect(thinkingLevelFlashOptions["openai-compatible"]?.thinkingConfig).toMatchObject({
        thinkingLevel: "minimal",
        includeThoughts: false,
      })

      const thinkingLevelProOptions = getProviderOptions(
        "gemini-3-pro-preview",
        "openai-compatible",
      )
      expect(thinkingLevelProOptions["openai-compatible"]?.thinkingConfig).toMatchObject({
        thinkingLevel: "minimal",
        includeThoughts: false,
      })

      const thinkingLevel31ProOptions = getProviderOptions(
        "gemini-3.1-pro-preview",
        "openai-compatible",
      )
      expect(thinkingLevel31ProOptions["openai-compatible"]?.thinkingConfig).toMatchObject({
        thinkingLevel: "minimal",
        includeThoughts: false,
      })

      const thinkingLevel35FlashOptions = getProviderOptions(
        "gemini-3.5-flash",
        "openai-compatible",
      )
      expect(thinkingLevel35FlashOptions["openai-compatible"]?.thinkingConfig).toMatchObject({
        thinkingLevel: "minimal",
        includeThoughts: false,
      })

      const thinkingLevelFlashLatestOptions = getProviderOptions(
        "gemini-flash-latest",
        "openai-compatible",
      )
      expect(thinkingLevelFlashLatestOptions["openai-compatible"]?.thinkingConfig).toMatchObject({
        thinkingLevel: "minimal",
        includeThoughts: false,
      })

      const thinkingLevelProLatestOptions = getProviderOptions(
        "gemini-pro-latest",
        "openai-compatible",
      )
      expect(thinkingLevelProLatestOptions["openai-compatible"]?.thinkingConfig).toMatchObject({
        thinkingLevel: "low",
        includeThoughts: false,
      })
    })

    it("should return options for claude models", () => {
      const options = getProviderOptions("claude-3-5-sonnet", "openai-compatible")
      expect(options["openai-compatible"]).toBeDefined()
      expect(options["openai-compatible"]?.thinking).toEqual({ type: "disabled" })

      const mixedCaseOptions = getProviderOptions("Claude-3-5-Sonnet", "openai-compatible")
      expect(mixedCaseOptions["openai-compatible"]?.thinking).toEqual({ type: "disabled" })
    })

    it("should return options for OpenAI o1/o3/o4 reasoning models", () => {
      const o1Options = getProviderOptions("o1-preview", "openai-compatible")
      expect(o1Options["openai-compatible"]?.reasoningEffort).toBe("low")

      const o3Options = getProviderOptions("o3-mini", "openai-compatible")
      expect(o3Options["openai-compatible"]?.reasoningEffort).toBe("low")

      const o4MiniOptions = getProviderOptions("o4-mini", "openai-compatible")
      expect(o4MiniOptions["openai-compatible"]?.reasoningEffort).toBe("low")
    })

    it("should return options for Grok 3 models", () => {
      const options = getProviderOptions("grok-3.2", "openai-compatible")
      expect(options["openai-compatible"]?.reasoning).toEqual({ effort: "none" })
    })

    it("should apply broader Kimi defaults for non-instruct K2 variants", () => {
      const kimiOptions = getProviderOptions("kimi-k2-turbo", "openai-compatible")
      expect(kimiOptions["openai-compatible"]?.thinking).toEqual({ type: "disabled" })
      expect(kimiOptions["openai-compatible"]?.reasoningHistory).toBe("disabled")

      const instructOptions = getProviderOptions("kimi-k2-instruct-0905", "openai-compatible")
      expect(instructOptions).toEqual({})
    })

    it("should apply broader Alibaba defaults to Qwen variants", () => {
      const flashOptions = getProviderOptions("qwen3.5-flash", "openai-compatible")
      expect(flashOptions["openai-compatible"]?.enableThinking).toBe(false)
    })

    it("should keep explicit thinking-only Qwen variants untouched", () => {
      const options = getProviderOptions("qwen3-thinking-2507", "openai-compatible")
      expect(options).toEqual({})
    })

    it("should not apply Qwen defaults to qwen-3- model ids", () => {
      expect(getProviderOptions("qwen-3-235b-a22b-instruct-2507", "openai-compatible")).toEqual({})
      expect(getProviderOptions("qwen-3-32b", "openai-compatible")).toEqual({})
    })

    it("should apply reasoning effort defaults to namespaced Qwen3 model ids", () => {
      const qwen3Options = getProviderOptions("qwen/qwen3-32b", "openai-compatible")
      expect(qwen3Options["openai-compatible"]?.reasoningEffort).toBe("none")

      const nextOptions = getProviderOptions(
        "Qwen/Qwen3-Next-80B-A3B-Instruct",
        "openai-compatible",
      )
      expect(nextOptions["openai-compatible"]?.reasoningEffort).toBe("none")
    })

    it("should apply broadened Qwen defaults to non-Qwen3 provider-prefixed model ids", () => {
      const options = getProviderOptions("Qwen/Qwen2.5-72B-Instruct", "openai-compatible")
      expect(options["openai-compatible"]?.enableThinking).toBe(false)
    })

    it("should keep provider-prefixed Kimi instruct model ids untouched", () => {
      expect(getProviderOptions("moonshotai/Kimi-K2-Instruct", "openai-compatible")).toEqual({})
    })

    it("should return empty object for non-matching models", () => {
      const options = getProviderOptions("some-random-model", "openai-compatible")
      expect(options).toEqual({})
    })
  })

  describe("glm model pattern matching", () => {
    it("should match GLM-* models (case-insensitive)", () => {
      const uppercase = getProviderOptions("GLM-4-Plus", "openai-compatible")
      expect(uppercase["openai-compatible"]!.thinking).toEqual({ type: "disabled" })

      const lowercase = getProviderOptions("glm-4-flash", "openai-compatible")
      expect(lowercase["openai-compatible"]!.thinking).toEqual({ type: "disabled" })
    })

    it("should only match models starting with GLM-", () => {
      const middle = getProviderOptions("my-glm-model", "openai-compatible")
      expect(middle["openai-compatible"]).toBeUndefined()

      const end = getProviderOptions("model-GLM", "openai-compatible")
      expect(end["openai-compatible"]).toBeUndefined()
    })
  })

  describe("user provider option overrides", () => {
    it("should treat an explicit empty object as a user override", () => {
      const options = getProviderOptionsWithOverride("qwen3-max", "openai-compatible", {})
      expect(options).toEqual({ "openai-compatible": {} })
    })

    it("should fall back to recommendations when user options are undefined", () => {
      const options = getProviderOptionsWithOverride("qwen3-max", "openai-compatible")
      expect(options).toEqual({ "openai-compatible": { enableThinking: false } })
    })

    it("should use user options as-is without merging matched defaults", () => {
      const options = getProviderOptionsWithOverride("qwen3-max", "openai-compatible", {
        foo: "bar",
      })
      expect(options).toEqual({ "openai-compatible": { foo: "bar" } })
    })

    it("should skip reasoning-only recommendations when top-level reasoning is explicit", () => {
      const options = getProviderOptionsWithOverride(
        "o4-mini",
        "openai-compatible",
        undefined,
        "low",
      )
      expect(options).toBeUndefined()
    })

    it("should preserve explicit user provider options when top-level reasoning is explicit", () => {
      const options = getProviderOptionsWithOverride(
        "o4-mini",
        "openai-compatible",
        { reasoningEffort: "high" },
        "low",
      )
      expect(options).toEqual({ "openai-compatible": { reasoningEffort: "high" } })
    })

    it("should normalize common OpenAI-compatible snake_case aliases", () => {
      const options = getProviderOptionsWithOverride("glm-4-flash", "openai-compatible", {
        reasoning_effort: "minimal",
        verbosity: "low",
        foo: "bar",
      })

      expect(options).toEqual({
        "openai-compatible": {
          reasoningEffort: "minimal",
          textVerbosity: "low",
          foo: "bar",
        },
      })
    })

    it("should prefer canonical OpenAI-compatible keys when both forms are present", () => {
      const options = getProviderOptionsWithOverride("glm-4-flash", "openai-compatible", {
        reasoning_effort: "high",
        reasoningEffort: "minimal",
        verbosity: "high",
        textVerbosity: "low",
      })

      expect(options).toEqual({
        "openai-compatible": {
          reasoningEffort: "minimal",
          textVerbosity: "low",
        },
      })
    })

    it("should not normalize non-openai-compatible provider option names", () => {
      const options = getProviderOptionsWithOverride("glm-4-flash", "other-provider", {
        reasoning_effort: "minimal",
        verbosity: "low",
      })

      expect(options).toEqual({
        "other-provider": {
          reasoning_effort: "minimal",
          verbosity: "low",
        },
      })
    })
  })

  describe("recommendation metadata", () => {
    it("should expose the matched rule index for UI suggestion state", () => {
      const geminiMatch = getRecommendedProviderOptionsMatch("gemini-2.5-pro")
      const qwenMatch = getRecommendedProviderOptionsMatch("qwen3-max")

      expect(geminiMatch?.matchIndex).toBeTypeOf("number")
      expect(qwenMatch?.matchIndex).toBeTypeOf("number")
      expect(geminiMatch?.matchIndex).not.toBe(qwenMatch?.matchIndex)
    })

    it("should return undefined for models without recommendations", () => {
      expect(getRecommendedProviderOptionsMatch("plain-model")).toBeUndefined()
    })

    it("should expose recommendation matches for newly covered defaults", () => {
      expect(getRecommendedProviderOptionsMatch("kimi-k2-turbo")?.options).toEqual({
        thinking: { type: "disabled" },
        reasoningHistory: "disabled",
      })

      expect(getRecommendedProviderOptionsMatch("qwen3.5-flash")?.options).toEqual({
        enableThinking: false,
      })
    })
  })
})
