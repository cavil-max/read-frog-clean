import type { SubtitlesFragment } from "../../types"
import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  sendMessage: vi.fn<(...args: any[]) => any>(),
}))

vi.mock("@/utils/message", () => ({ sendMessage: mocks.sendMessage }))

const LOCAL_REF = { kind: "local" as const, config: { id: "openai-compatible-default" } as never }

/** `chars` characters of text per fragment, one second apart. */
function makeFragments(count: number, chars: number): SubtitlesFragment[] {
  return Array.from({ length: count }, (_, i) => ({
    text: "x".repeat(chars),
    start: i * 1000,
    end: i * 1000 + 999,
  }))
}

/** Echo each input cue back as simplified VTT so the result length is countable. */
function vttEchoingInput(jsonContent: string): string {
  const cues = JSON.parse(jsonContent) as Array<{ s: number; e: number; t: string }>
  return `WEBVTT\n\n${cues.map((c) => `${c.s} --> ${c.e}\n${c.t}`).join("\n\n")}`
}

describe("aiSegmentBlock", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.sendMessage.mockImplementation(async (_name: string, data: { jsonContent: string }) =>
      vttEchoingInput(data.jsonContent),
    )
  })

  it("returns fragments unchanged when the input list is empty", async () => {
    const { aiSegmentBlock } = await import("../ai-segmentation")

    await expect(aiSegmentBlock([], LOCAL_REF)).resolves.toEqual([])
    expect(mocks.sendMessage).not.toHaveBeenCalled()
  })

  it("sends the whole block to the background in one call and parses the result", async () => {
    const { aiSegmentBlock } = await import("../ai-segmentation")

    const fragments = makeFragments(5, 50)
    const result = await aiSegmentBlock(fragments, LOCAL_REF)

    expect(mocks.sendMessage).toHaveBeenCalledTimes(1)
    expect(mocks.sendMessage).toHaveBeenCalledWith("aiSegmentSubtitles", {
      jsonContent: expect.stringContaining('"s":0'),
      providerRef: LOCAL_REF,
    })
    expect(result).toHaveLength(fragments.length)
  })

  it("throwing on an empty segmentation result surfaces as an error", async () => {
    mocks.sendMessage.mockResolvedValue("WEBVTT\n\n")
    const { aiSegmentBlock } = await import("../ai-segmentation")

    await expect(aiSegmentBlock(makeFragments(2, 10), LOCAL_REF)).rejects.toThrow(
      /returned empty result/,
    )
  })
})
