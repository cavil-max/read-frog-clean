import type {
  BackgroundStructuredObjectStreamSnapshot,
  BackgroundTextStreamSnapshot,
} from "@/types/background-stream"
import { beforeEach, describe, expect, it, vi } from "vitest"

const streamTextMock = vi.fn<(...args: any[]) => any>()
const outputObjectMock = vi.fn<(...args: any[]) => any>((params: Record<string, unknown>) => params)
const getModelByIdMock = vi.fn<(...args: any[]) => any>()
const loggerErrorMock = vi.fn<(...args: any[]) => any>()
const generateTextMock = vi.fn<(...args: any[]) => any>(async () => ({ text: "  translated  " }))
const parsePartialJsonMock = vi.fn<(...args: any[]) => any>(async (text: string | undefined) => {
  if (!text) {
    return { state: "undefined-input", value: undefined }
  }

  try {
    return { state: "successful-parse", value: JSON.parse(text) }
  } catch {
    try {
      return { state: "repaired-parse", value: JSON.parse(`${text}}`) }
    } catch {
      return { state: "failed-parse", value: undefined }
    }
  }
})

class MockNoOutputGeneratedError extends Error {
  static isInstance(error: unknown): error is MockNoOutputGeneratedError {
    return error instanceof MockNoOutputGeneratedError
  }
}

vi.mock("ai", () => ({
  streamText: streamTextMock,
  generateText: generateTextMock,
  parsePartialJson: parsePartialJsonMock,
  NoOutputGeneratedError: MockNoOutputGeneratedError,
  Output: {
    object: outputObjectMock,
  },
}))

vi.mock("@/utils/providers/model", () => ({
  getModelById: getModelByIdMock,
  getLanguageModelForConfig: vi.fn<(...args: any[]) => any>(() => "mock-model"),
}))

vi.mock("@/utils/logger", () => ({
  logger: {
    error: loggerErrorMock,
  },
}))

function createMockPort(name: string) {
  let messageListener: ((message: unknown) => void | Promise<void>) | undefined
  let disconnectListener: (() => void) | undefined

  const postMessage = vi.fn<(...args: any[]) => any>()
  const disconnect = vi.fn<(...args: any[]) => any>()

  const port = {
    name,
    postMessage,
    disconnect,
    onMessage: {
      addListener: vi.fn<(...args: any[]) => any>(
        (listener: (message: unknown) => void | Promise<void>) => {
          messageListener = listener
        },
      ),
      removeListener: vi.fn<(...args: any[]) => any>(
        (listener: (message: unknown) => void | Promise<void>) => {
          if (messageListener === listener) {
            messageListener = undefined
          }
        },
      ),
    },
    onDisconnect: {
      addListener: vi.fn<(...args: any[]) => any>((listener: () => void) => {
        disconnectListener = listener
      }),
      removeListener: vi.fn<(...args: any[]) => any>((listener: () => void) => {
        if (disconnectListener === listener) {
          disconnectListener = undefined
        }
      }),
    },
  }

  return {
    port,
    postMessage,
    disconnect,
    async emitMessage(message: unknown) {
      if (!messageListener) {
        throw new Error("Port message listener is not registered")
      }
      await messageListener(message)
    },
    emitDisconnect() {
      disconnectListener?.()
    },
  }
}

describe("background-stream", () => {
  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
  })

  it("streams structured object output from background", async () => {
    getModelByIdMock.mockResolvedValue("mock-model")
    streamTextMock.mockReturnValue({
      stream: (async function* () {
        yield { type: "text-delta", text: '{"score":97' }
        yield { type: "text-delta", text: ',"summary":"Strong argument structure"}' }
        yield { type: "finish", finishReason: "stop" }
      })(),
      get output() {
        throw new Error("structured stream should not consume output separately")
      },
      get partialOutputStream() {
        throw new Error("structured stream should not consume partialOutputStream separately")
      },
    })

    const chunkSnapshots: BackgroundStructuredObjectStreamSnapshot[] = []
    const { runStructuredObjectStreamInBackground } = await import("../background-stream")
    const result = await runStructuredObjectStreamInBackground(
      {
        providerId: "openai-default",
        prompt: "Analyze selection",
        outputSchema: [
          { name: "score", type: "number" },
          { name: "summary", type: "string" },
        ],
      },
      {
        onChunk: (snapshot) => {
          chunkSnapshots.push(snapshot)
        },
      },
    )

    expect(getModelByIdMock).toHaveBeenCalledWith("openai-default")
    expect(streamTextMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "mock-model",
        prompt: "Analyze selection",
      }),
    )
    expect(result).toEqual({
      output: {
        score: 97,
        summary: "Strong argument structure",
      },
      thinking: {
        status: "complete",
        text: "",
      },
    })
    expect(chunkSnapshots).toEqual([
      {
        output: { score: 97 },
        thinking: {
          status: "complete",
          text: "",
        },
      },
      {
        output: { score: 97, summary: "Strong argument structure" },
        thinking: {
          status: "complete",
          text: "",
        },
      },
    ])

    const schemaArg = outputObjectMock.mock.calls[0]![0].schema as {
      safeParse: (value: unknown) => { success: boolean }
    }
    expect(
      schemaArg.safeParse({
        score: 99,
        summary: "text",
      }).success,
    ).toBe(true)
    expect(
      schemaArg.safeParse({
        score: null,
        summary: null,
      }).success,
    ).toBe(true)
    expect(
      schemaArg.safeParse({
        score: "99",
        summary: "text",
      }).success,
    ).toBe(false)
  })

  it("streams text output from background via the local provider", async () => {
    getModelByIdMock.mockResolvedValue("mock-model")
    streamTextMock.mockReturnValue({
      stream: (async function* () {
        yield { type: "text-delta", text: "Hello" }
        yield { type: "reasoning-start", id: "reasoning-1" }
        yield { type: "reasoning-delta", id: "reasoning-1", text: "thinking through" }
        yield { type: "reasoning-end", id: "reasoning-1" }
        yield { type: "text-delta", text: " world" }
        yield { type: "finish", finishReason: "stop" }
      })(),
      get output() {
        throw new Error("text stream should not consume output separately")
      },
      get partialOutputStream() {
        throw new Error("text stream should not consume partialOutputStream separately")
      },
    })

    const chunkSnapshots: BackgroundTextStreamSnapshot[] = []
    const { runStreamTextInBackground } = await import("../background-stream")
    const result = await runStreamTextInBackground(
      {
        providerId: "openai-default",
        instructions: "Translate",
        prompt: "Hello world",
      },
      {
        onChunk: (snapshot) => {
          chunkSnapshots.push(snapshot)
        },
      },
    )

    expect(getModelByIdMock).toHaveBeenCalledWith("openai-default")
    expect(result.output).toBe("Hello world")
    expect(result.thinking).toEqual({ status: "complete", text: "thinking through" })
    expect(chunkSnapshots.at(-1)).toEqual(result)
  })

  it("streams note suggestions through the local structured-object path", async () => {
    getModelByIdMock.mockResolvedValue("mock-model")
    streamTextMock.mockReturnValue({
      stream: (async function* () {
        yield {
          type: "text-delta",
          text: JSON.stringify({
            summaryFieldName: "Definition",
            notes: [{ fields: [{ name: "Term", value: "ephemeral" }] }],
          }),
        }
        yield { type: "finish", finishReason: "stop" }
      })(),
    })

    const { runNoteSuggestionStreamInBackground } = await import("../background-stream")
    const result = await runNoteSuggestionStreamInBackground({
      providerId: "openai-default",
      instructions: "Build a dictionary note",
      prompt: "Suggest notes for ephemeral",
    })

    expect(result.output).toEqual({
      summaryFieldName: "Definition",
      notes: [{ fields: [{ name: "Term", value: "ephemeral" }] }],
    })
  })

  it("generates text for a local provider ref through generateTextForProviderRef", async () => {
    const { DEFAULT_PROVIDER_CONFIG } = await import("@/utils/constants/providers")
    const { generateTextForProviderRef } = await import("../background-stream")

    const text = await generateTextForProviderRef({
      providerRef: {
        kind: "local",
        config: {
          ...DEFAULT_PROVIDER_CONFIG["openai-compatible"],
          id: "openai-default",
        },
      },
      instructions: "instructions",
      prompt: "prompt",
    })

    expect(generateTextMock).toHaveBeenCalledTimes(1)
    expect(text).toBe("translated")
  })

  it("handles a structured-object port handshake end to end", async () => {
    getModelByIdMock.mockResolvedValue("mock-model")
    streamTextMock.mockReturnValue({
      stream: (async function* () {
        yield { type: "text-delta", text: '{"ok":"yes"}' }
        yield { type: "finish", finishReason: "stop" }
      })(),
      get output() {
        throw new Error("structured stream should not consume output separately")
      },
      get partialOutputStream() {
        throw new Error("structured stream should not consume partialOutputStream separately")
      },
    })

    const { handleStreamStructuredObjectPort } = await import("../background-stream")
    const mockPort = createMockPort("stream-structured-object")
    handleStreamStructuredObjectPort(mockPort.port as never)

    await mockPort.emitMessage({ type: "ping" })
    await mockPort.emitMessage({
      type: "start",
      requestId: "req-1",
      payload: {
        providerId: "openai-default",
        prompt: "Analyze",
        outputSchema: [{ name: "ok", type: "string" }],
      },
    })

    expect(mockPort.postMessage).toHaveBeenCalledWith({
      type: "done",
      requestId: "req-1",
      data: {
        output: { ok: "yes" },
        thinking: { status: "complete", text: "" },
      },
    })
    expect(mockPort.disconnect).toHaveBeenCalled()
  })

  it("routes unknown ports as unhandled", async () => {
    const { dispatchBackgroundStreamPort } = await import("../background-stream")
    const { port } = createMockPort("unknown-port")
    expect(dispatchBackgroundStreamPort(port as never)).toBe(false)
  })
})
