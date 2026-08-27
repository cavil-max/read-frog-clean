// @vitest-environment jsdom
import type { ReactNode } from "react"
import type { TTSConfig } from "@/types/config/tts"
import { act, renderHook, waitFor } from "@testing-library/react"
import { createStore, Provider } from "jotai"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { configAtom } from "@/utils/atoms/config"
import { DEFAULT_CONFIG } from "@/utils/constants/config"

const speakMock = vi.fn<(...args: any[]) => any>()

vi.mock("@/utils/tts-playback/speech-synthesis-adapter", () => ({
  speechSynthesisAdapter: {
    speak: speakMock,
    pause: vi.fn<(...args: any[]) => any>(),
    resume: vi.fn<(...args: any[]) => any>(),
    cancel: vi.fn<(...args: any[]) => any>(),
    listVoices: vi.fn<(...args: any[]) => any>(() => []),
  },
  selectVoice: vi.fn<(...args: any[]) => any>(),
}))

const detectLanguageMock = vi.fn<(...args: any[]) => any>()
vi.mock("@/utils/content/language", () => ({
  detectLanguage: detectLanguageMock,
}))

vi.mock("@/components/ui/base-ui/toast", () => ({
  toastManager: { add: vi.fn<(...args: any[]) => any>() },
}))

const { useTextToSpeech } = await import("../use-text-to-speech")

function wrapper(store: ReturnType<typeof createStore>) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <Provider store={store}>{children}</Provider>
  }
}

function createStoreWithTTS(ttsConfigOverrides: Partial<TTSConfig> = {}) {
  const store = createStore()
  const config = structuredClone(DEFAULT_CONFIG)
  config.tts = { ...config.tts, ...ttsConfigOverrides }
  store.set(configAtom, config)
  return store
}

function createSpeakHandle() {
  const cancel = vi.fn<(...args: any[]) => any>()
  let resolvePromise: (() => void) | undefined
  const promise = new Promise<void>((resolve) => {
    resolvePromise = resolve
  })
  return { cancel, promise, resolve: (): void => resolvePromise?.() }
}

describe("useTextToSpeech", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    speakMock.mockReturnValue({
      promise: Promise.resolve(),
      cancel: vi.fn<(...args: any[]) => any>(),
    })
  })

  it("speaks through the local adapter with voice preferences and normalized dials", async () => {
    const store = createStoreWithTTS({
      voiceURI: "zh-voice",
      voiceLang: "zh-TW",
      rate: 50,
      pitch: -25,
      volume: 0,
    })
    const { result } = renderHook(() => useTextToSpeech(), { wrapper: wrapper(store) })

    await act(async () => {
      await result.current.play("你好", store.get(configAtom).tts)
    })

    expect(speakMock).toHaveBeenCalledTimes(1)
    expect(speakMock).toHaveBeenCalledWith("你好", {
      lang: "zh-TW",
      voiceURI: "zh-voice",
      voiceLang: "zh-TW",
      rate: 1.5,
      pitch: 0.75,
      volume: 1,
    })
  })

  it("detects the language when no explicit voice language is pinned", async () => {
    const store = createStoreWithTTS({})
    detectLanguageMock.mockResolvedValue("cmn")
    const { result } = renderHook(() => useTextToSpeech(), { wrapper: wrapper(store) })

    await act(async () => {
      await result.current.play("hello", store.get(configAtom).tts)
    })

    expect(detectLanguageMock).toHaveBeenCalledTimes(1)
    expect(speakMock).toHaveBeenCalledWith("hello", expect.objectContaining({ lang: "cmn" }))
  })

  it("cancels the in-flight utterance on stop", async () => {
    const store = createStoreWithTTS({})
    const handle = createSpeakHandle()
    speakMock.mockReturnValue(handle)
    const { result } = renderHook(() => useTextToSpeech(), { wrapper: wrapper(store) })

    act(() => {
      void result.current.play("hello", store.get(configAtom).tts)
    })

    await waitFor(() => expect(speakMock).toHaveBeenCalledTimes(1))
    act(() => {
      result.current.stop()
    })

    expect(handle.cancel).toHaveBeenCalledTimes(1)
    act(() => handle.resolve())
  })

  it("surfaces a rejection from the adapter as a speech error", async () => {
    const store = createStoreWithTTS({})
    speakMock.mockReturnValue({
      promise: Promise.reject(new Error("Speech synthesis failed")),
      cancel: vi.fn<(...args: any[]) => any>(),
    })
    const { result } = renderHook(() => useTextToSpeech(), { wrapper: wrapper(store) })

    await act(async () => {
      await result.current.play("hello", store.get(configAtom).tts)
    })

    expect(result.current.error?.message).toBe("Speech synthesis failed")
  })
})
