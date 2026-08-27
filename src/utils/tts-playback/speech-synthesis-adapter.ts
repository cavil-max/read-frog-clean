export interface SpeakOptions {
  /** BCP-47-ish language hint for voice selection (may be an ISO 639-3 code). */
  lang?: string
  /** Web Speech rate (1 is normal). */
  rate?: number
  /** Web Speech pitch (1 is normal). */
  pitch?: number
  /** Web Speech volume in [0, 1]. */
  volume?: number
  /** Explicit preferred voice URI. */
  voiceURI?: string
  /** Explicit preferred voice language (e.g. "zh-TW"); takes precedence for matching. */
  voiceLang?: string
}

export interface SpeakHandle {
  /** Resolves when the utterance finishes (or is cancelled), rejects on error. */
  promise: Promise<void>
  /** Cancels the current utterance. */
  cancel: () => void
}

export interface SpeechSynthesisAdapter {
  speak: (text: string, options?: SpeakOptions) => SpeakHandle
  pause: () => void
  resume: () => void
  cancel: () => void
  listVoices: () => SpeechSynthesisVoice[]
}

function getSpeechSynthesis(): SpeechSynthesis | undefined {
  return (globalThis as Record<string, unknown>).speechSynthesis as SpeechSynthesis | undefined
}

function getUtteranceConstructor(): typeof SpeechSynthesisUtterance | undefined {
  return (globalThis as Record<string, unknown>).SpeechSynthesisUtterance as
    | typeof SpeechSynthesisUtterance
    | undefined
}

export function selectVoice(
  voices: SpeechSynthesisVoice[],
  options: SpeakOptions = {},
): SpeechSynthesisVoice | null {
  if (voices.length === 0) {
    return null
  }

  const explicitURI = options.voiceURI?.trim()
  if (explicitURI) {
    const byURI = voices.find((voice) => voice.voiceURI === explicitURI)
    if (byURI) {
      return byURI
    }
  }

  // The pinned voice language wins, then the detected-language hint. Match an
  // exact BCP-47 tag first, then the primary subtag (e.g. "zh" matches
  // "zh-CN" and "zh-TW" voices).
  const preferredLang = options.voiceLang?.trim() || options.lang?.trim()
  if (preferredLang) {
    const normalized = preferredLang.toLowerCase()
    const exact = voices.find((voice) => voice.lang.toLowerCase() === normalized)
    if (exact) {
      return exact
    }
    const primary = normalized.split("-")[0]!
    const primaryMatch = voices.find((voice) => voice.lang.toLowerCase().startsWith(primary))
    if (primaryMatch) {
      return primaryMatch
    }
  }

  // No usable hint: let the platform's first (usually default) voice speak.
  return voices[0] ?? null
}

function normalizeSpeakOptions(options: SpeakOptions = {}): SpeakOptions {
  return {
    ...options,
    lang: options.lang?.trim() || undefined,
    voiceURI: options.voiceURI?.trim() || undefined,
    voiceLang: options.voiceLang?.trim() || undefined,
  }
}

export const speechSynthesisAdapter: SpeechSynthesisAdapter = {
  speak(text, options = {}) {
    const speechSynthesis = getSpeechSynthesis()
    const Utterance = getUtteranceConstructor()
    if (!speechSynthesis || !Utterance) {
      return {
        promise: Promise.reject(new Error("speechSynthesis is not available in this browser")),
        cancel: () => {},
      }
    }

    const normalizedOptions = normalizeSpeakOptions(options)
    const utterance = new Utterance(text)
    if (normalizedOptions.lang) {
      utterance.lang = normalizedOptions.lang
    }
    utterance.rate = normalizedOptions.rate ?? 1
    utterance.pitch = normalizedOptions.pitch ?? 1
    utterance.volume = normalizedOptions.volume ?? 1

    const voice = selectVoice(speechSynthesis.getVoices(), normalizedOptions)
    if (voice) {
      utterance.voice = voice
    }

    let settle: ((ok: boolean, error?: Error) => void) | undefined
    const promise = new Promise<void>((resolve, reject) => {
      settle = (ok, error) => {
        if (ok) {
          resolve()
        } else {
          reject(error ?? new Error("Speech synthesis failed"))
        }
      }
      utterance.onend = () => settle?.(true)
      utterance.onerror = () => settle?.(false, new Error("Speech synthesis failed"))
      speechSynthesis.speak(utterance)
    })

    return {
      promise,
      // The platform calls onend/onerror for most cancels, but not reliably in
      // every browser; settle the promise here too so callers never hang.
      cancel: () => {
        speechSynthesis.cancel()
        settle?.(true)
      },
    }
  },

  pause() {
    getSpeechSynthesis()?.pause()
  },

  resume() {
    getSpeechSynthesis()?.resume()
  },

  cancel() {
    getSpeechSynthesis()?.cancel()
  },

  listVoices() {
    return getSpeechSynthesis()?.getVoices() ?? []
  },
}
