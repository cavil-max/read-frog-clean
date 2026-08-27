import type { TTSConfig } from "@/types/config/tts"
import { useAtomValue } from "jotai"
import { useRef, useState } from "react"
import { toastManager } from "@/components/ui/base-ui/toast"
import { configFieldsAtomMap } from "@/utils/atoms/config"
import { detectLanguage } from "@/utils/content/language"
import { i18n } from "@/utils/i18n"
import { speechSynthesisAdapter } from "@/utils/tts-playback/speech-synthesis-adapter"

interface PlayAudioParams {
  text: string
  ttsConfig: TTSConfig
  /** Immediate preview override (e.g. the voice currently selected in settings). */
  previewVoice?: { voiceURI: string; voiceLang: string }
}

const TTS_ERROR_TOAST_ID = "tts-synthesize-error"

/**
 * Maps the stored percentage dials (each an offset from normal) onto the Web
 * Speech API's numeric ranges: rate 0.1–10, pitch 0–2, volume 0–1.
 */
function toWebSpeechRate(configRate: number): number {
  return Math.min(10, Math.max(0.1, 1 + configRate / 100))
}

function toWebSpeechPitch(configPitch: number): number {
  return Math.min(2, Math.max(0, 1 + configPitch / 100))
}

function toWebSpeechVolume(configVolume: number): number {
  return Math.min(1, Math.max(0, 1 + configVolume / 100))
}

export function useTextToSpeech() {
  const languageDetection = useAtomValue(configFieldsAtomMap.languageDetection)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const activeHandleRef = useRef<{ cancel: () => void } | null>(null)
  const playTokenRef = useRef(0)

  const stop = () => {
    playTokenRef.current += 1
    activeHandleRef.current?.cancel()
    activeHandleRef.current = null
    setIsPlaying(false)
    setIsPending(false)
  }

  const play = async ({ text, ttsConfig, previewVoice }: PlayAudioParams): Promise<void> => {
    stop()
    const token = ++playTokenRef.current

    // A pinned voice language (from the chosen voice or a preview override) skips
    // detection; otherwise detect the text's language so the platform can pick
    // a matching voice when one exists.
    const requestedLang = previewVoice?.voiceLang ?? ttsConfig.voiceLang
    const detectedLang = requestedLang
      ? undefined
      : await detectLanguage(text, {
          minLength: 0,
          enableLLM: languageDetection.mode === "llm",
        }).catch(() => null)
    if (token !== playTokenRef.current) {
      return
    }

    // A per-language voice override (picked in settings) beats the global
    // preference; a preview override beats both; unset lets the platform
    // choose.
    const languageOverride =
      requestedLang === undefined && detectedLang
        ? ttsConfig.languageVoices[detectedLang]
        : undefined

    const handle = speechSynthesisAdapter.speak(text, {
      lang: requestedLang ?? detectedLang ?? undefined,
      voiceURI: previewVoice?.voiceURI ?? languageOverride ?? ttsConfig.voiceURI,
      voiceLang: requestedLang,
      rate: toWebSpeechRate(ttsConfig.rate),
      pitch: toWebSpeechPitch(ttsConfig.pitch),
      volume: toWebSpeechVolume(ttsConfig.volume),
    })
    activeHandleRef.current = handle
    setIsPending(true)
    setIsPlaying(true)

    try {
      await handle.promise
    } catch (speakError) {
      if (token !== playTokenRef.current) {
        return
      }
      const nextError = speakError instanceof Error ? speakError : new Error(String(speakError))
      setError(nextError)
      toastManager.add({
        type: "error",
        title: i18n.t("speak.failedToGenerateSpeech"),
        id: TTS_ERROR_TOAST_ID,
        description: nextError.message,
      })
    } finally {
      if (token === playTokenRef.current) {
        activeHandleRef.current = null
        setIsPending(false)
        setIsPlaying(false)
      }
    }
  }

  return {
    play: (text: string, ttsConfig: TTSConfig, options?: { voiceURI: string; voiceLang: string }) =>
      play({ text, ttsConfig, previewVoice: options && { ...options } }),
    stop,
    isFetching: isPending && !isPlaying,
    isPlaying,
    error,
  }
}
