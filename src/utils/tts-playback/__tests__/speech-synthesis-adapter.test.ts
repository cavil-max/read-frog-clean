// @vitest-environment jsdom
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest"
import { selectVoice, speechSynthesisAdapter } from "../speech-synthesis-adapter"

const ORIGINAL_GLOBALS = {
  speechSynthesis: globalThis.speechSynthesis,
  SpeechSynthesisUtterance: (globalThis as Record<string, unknown>).SpeechSynthesisUtterance,
}

function createMockVoice(overrides: Partial<SpeechSynthesisVoice> = {}): SpeechSynthesisVoice {
  return {
    voiceURI: "mock-voice",
    name: "Mock Voice",
    lang: "en-US",
    localService: true,
    default: false,
    ...overrides,
  }
}

function createMockSpeechSynthesis(voices: SpeechSynthesisVoice[] = []) {
  const synthesis = {
    speak: vi.fn<(...args: any[]) => any>(),
    pause: vi.fn<(...args: any[]) => any>(),
    resume: vi.fn<(...args: any[]) => any>(),
    cancel: vi.fn<(...args: any[]) => any>(),
    getVoices: vi.fn<(...args: any[]) => any>(() => voices),
  }
  return { synthesis, voices }
}

class MockUtterance {
  static instances: MockUtterance[] = []
  text: string
  lang = ""
  rate = 1
  pitch = 1
  volume = 1
  voice: SpeechSynthesisVoice | null = null
  onend: (() => void) | null = null
  onerror: (() => void) | null = null

  constructor(text: string) {
    this.text = text
    MockUtterance.instances.push(this)
  }
}

describe("speechSynthesisAdapter", () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
    MockUtterance.instances = []
  })

  afterAll(() => {
    vi.unstubAllGlobals()
    if (ORIGINAL_GLOBALS.speechSynthesis !== undefined) {
      vi.stubGlobal("speechSynthesis", ORIGINAL_GLOBALS.speechSynthesis)
    }
    if (ORIGINAL_GLOBALS.SpeechSynthesisUtterance !== undefined) {
      vi.stubGlobal("SpeechSynthesisUtterance", ORIGINAL_GLOBALS.SpeechSynthesisUtterance)
    }
  })

  function stubSynthesis(utt: typeof MockUtterance, voices: SpeechSynthesisVoice[] = []) {
    const { synthesis } = createMockSpeechSynthesis(voices)
    vi.stubGlobal("SpeechSynthesisUtterance", utt)
    vi.stubGlobal("speechSynthesis", synthesis)
    return synthesis
  }

  it("speaks with the requested text and options on a new utterance", () => {
    const synthesis = stubSynthesis(MockUtterance, [
      createMockVoice({ voiceURI: "zh-voice", lang: "zh-CN", name: "Zhong" }),
    ])

    speechSynthesisAdapter.speak("你好", {
      lang: "zh-TW",
      rate: 1.5,
      pitch: 1.2,
      volume: 0.8,
      voiceURI: "zh-voice",
    })

    expect(MockUtterance.instances).toHaveLength(1)
    const utterance = MockUtterance.instances[0]!
    expect(utterance.text).toBe("你好")
    expect(utterance.lang).toBe("zh-TW")
    expect(utterance.rate).toBe(1.5)
    expect(utterance.pitch).toBe(1.2)
    expect(utterance.volume).toBe(0.8)
    expect(utterance.voice?.voiceURI).toBe("zh-voice")
    expect(synthesis.speak).toHaveBeenCalledTimes(1)
    expect(synthesis.speak).toHaveBeenCalledWith(utterance)
  })

  it("forwards pause, resume, and cancel to speechSynthesis", () => {
    const synthesis = stubSynthesis(MockUtterance)

    speechSynthesisAdapter.pause()
    speechSynthesisAdapter.resume()
    speechSynthesisAdapter.cancel()

    expect(synthesis.pause).toHaveBeenCalledTimes(1)
    expect(synthesis.resume).toHaveBeenCalledTimes(1)
    expect(synthesis.cancel).toHaveBeenCalledTimes(1)
  })

  it("picks a voice by the requested language's primary subtag, falling back to a default voice", () => {
    const voices = [
      createMockVoice({ voiceURI: "zh-voice", lang: "zh-CN", name: "Zhong" }),
      createMockVoice({ voiceURI: "us-voice", lang: "en-US", name: "Avery" }),
      createMockVoice({ voiceURI: "jp-voice", lang: "ja-JP", name: "Haru" }),
    ]

    // "zh-TW" matches the "zh" prefix even though no zh-TW voice exists.
    expect(selectVoice(voices, { lang: "zh-TW" })?.voiceURI).toBe("zh-voice")
    // An exact mismatch ("fr") falls back to the first (default) voice.
    expect(selectVoice(voices, { lang: "fr" })?.voiceURI).toBe("zh-voice")
    // An explicit voiceURI preference wins over language matching.
    expect(selectVoice(voices, { lang: "zh-TW", voiceURI: "us-voice" })?.voiceURI).toBe("us-voice")
    // No lang preference with no voices leaves the browser to pick.
    expect(selectVoice([], {})).toBeNull()
  })

  it("resolves the speak promise on utterance end and rejects on error", async () => {
    const synthesis = stubSynthesis(MockUtterance)
    const { promise } = speechSynthesisAdapter.speak("hello")
    expect(MockUtterance.instances).toHaveLength(1)
    const utterance = MockUtterance.instances[0]!

    utterance.onend?.()
    await expect(promise).resolves.toBeUndefined()
    expect(synthesis.speak).toHaveBeenCalledTimes(1)

    const errorHandle = speechSynthesisAdapter.speak("boom")
    const errorUtterance = MockUtterance.instances.at(-1)!
    errorUtterance.onerror?.()
    await expect(errorHandle.promise).rejects.toThrow("Speech synthesis failed")
  })

  it("cancel settles the pending promise without leaving it hanging", async () => {
    stubSynthesis(MockUtterance)
    const { promise, cancel } = speechSynthesisAdapter.speak("hello")
    cancel()
    await expect(promise).resolves.toBeUndefined()
  })

  it("returns a rejected speak promise when speechSynthesis is unavailable", async () => {
    vi.stubGlobal("speechSynthesis", undefined)
    vi.stubGlobal("SpeechSynthesisUtterance", undefined)

    const { promise, cancel } = speechSynthesisAdapter.speak("hello")
    await expect(promise).rejects.toThrow(/not available/i)
    expect(() => cancel()).not.toThrow()
    expect(speechSynthesisAdapter.listVoices()).toEqual([])
  })

  it("lists the voices offered by the platform", () => {
    const voices = [
      createMockVoice({ voiceURI: "a", lang: "en-US" }),
      createMockVoice({ voiceURI: "b", lang: "fr-FR" }),
    ]
    stubSynthesis(MockUtterance, voices)

    expect(speechSynthesisAdapter.listVoices()).toEqual(voices)
  })
})
