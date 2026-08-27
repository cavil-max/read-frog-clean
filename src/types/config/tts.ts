import { z } from "zod"

export const ttsVoiceSchema = z.string().trim().min(1)

export const MIN_TTS_RATE = -100
export const MAX_TTS_RATE = 100
export const MIN_TTS_PITCH = -100
export const MAX_TTS_PITCH = 100
export const MIN_TTS_VOLUME = -100
export const MAX_TTS_VOLUME = 100

export const ttsRateSchema = z.coerce.number().int().min(MIN_TTS_RATE).max(MAX_TTS_RATE)
export const ttsPitchSchema = z.coerce.number().int().min(MIN_TTS_PITCH).max(MAX_TTS_PITCH)
export const ttsVolumeSchema = z.coerce.number().int().min(MIN_TTS_VOLUME).max(MAX_TTS_VOLUME)

export const ttsConfigSchema = z.object({
  /**
   * The chosen local voice, stored as its Web Speech `voiceURI`. Unset means
   * "let the platform/browser pick".
   */
  voiceURI: ttsVoiceSchema.optional(),
  /**
   * The chosen local voice's language tag (e.g. "zh-TW"). Used to match a
   * voice when `voiceURI` is stale or the platform changed voice lists.
   */
  voiceLang: ttsVoiceSchema.optional(),
  /**
   * Per-language local voice URI overrides keyed by ISO 639-3 code. Defaults
   * empty; the language picker may still fill it with local voice URIs.
   */
  languageVoices: z.record(z.string(), ttsVoiceSchema).default({}),
  rate: ttsRateSchema,
  pitch: ttsPitchSchema,
  volume: ttsVolumeSchema,
})

export type TTSConfig = z.infer<typeof ttsConfigSchema>
