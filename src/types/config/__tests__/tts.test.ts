import { describe, expect, it } from "vitest"
import {
  MAX_TTS_PITCH,
  MAX_TTS_RATE,
  MAX_TTS_VOLUME,
  MIN_TTS_PITCH,
  MIN_TTS_RATE,
  MIN_TTS_VOLUME,
  ttsConfigSchema,
  ttsPitchSchema,
  ttsRateSchema,
  ttsVoiceSchema,
  ttsVolumeSchema,
} from "../tts"

describe("tts config schema", () => {
  it("defaults the per-language voice map to empty and keeps dial ranges", () => {
    const parsed = ttsConfigSchema.safeParse({ rate: 0, pitch: 0, volume: 0 })
    expect(parsed.success).toBe(true)
    if (!parsed.success) {
      return
    }
    expect(parsed.data.languageVoices).toEqual({})
    expect(parsed.data.voiceURI).toBeUndefined()
    expect(parsed.data.voiceLang).toBeUndefined()
  })

  it("stores a preferred local voice by URI and language", () => {
    const parsed = ttsConfigSchema.safeParse({
      voiceURI: "com.apple.voice.compact.zh-CN.Tingting",
      voiceLang: "zh-CN",
      languageVoices: { cmn: "com.apple.voice.compact.zh-CN.Tingting" },
      rate: 0,
      pitch: 0,
      volume: 0,
    })
    expect(parsed.success).toBe(true)
    const config = parsed.success ? parsed.data : undefined
    expect(config?.voiceURI).toBe("com.apple.voice.compact.zh-CN.Tingting")
    expect(config?.voiceLang).toBe("zh-CN")
    expect(config?.languageVoices.cmn).toBe("com.apple.voice.compact.zh-CN.Tingting")
  })

  it("strips the legacy Edge defaultVoice field", () => {
    const parsed = ttsConfigSchema.safeParse({
      defaultVoice: "en-US-AndrewMultilingualNeural",
      rate: 0,
      pitch: 0,
      volume: 0,
    })
    expect(parsed.success).toBe(true)
    if (!parsed.success) {
      return
    }
    expect("defaultVoice" in parsed.data).toBe(false)
  })

  it("validates rate, pitch, and volume within their dial ranges", () => {
    expect(ttsRateSchema.safeParse(50).success).toBe(true)
    expect(ttsRateSchema.safeParse(101).success).toBe(false)
    expect(ttsPitchSchema.safeParse(-100).success).toBe(true)
    expect(ttsPitchSchema.safeParse(-101).success).toBe(false)
    expect(ttsVolumeSchema.safeParse(0).success).toBe(true)
    expect(ttsVolumeSchema.safeParse("nope").success).toBe(false)

    expect(MIN_TTS_RATE).toBe(-100)
    expect(MAX_TTS_RATE).toBe(100)
    expect(MIN_TTS_PITCH).toBe(-100)
    expect(MAX_TTS_PITCH).toBe(100)
    expect(MIN_TTS_VOLUME).toBe(-100)
    expect(MAX_TTS_VOLUME).toBe(100)
  })

  it("rejects blank voice URIs and accepts a non-empty local voice URI", () => {
    expect(
      ttsConfigSchema.safeParse({ voiceURI: "  ", rate: 0, pitch: 0, volume: 0 }).success,
    ).toBe(false)
    expect(ttsVoiceSchema.safeParse("com.apple.speech.synthesis.voice.samantha").success).toBe(true)
  })
})
