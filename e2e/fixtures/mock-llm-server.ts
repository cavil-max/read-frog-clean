import type { AddressInfo } from "node:net"
import { createServer, type IncomingMessage, type ServerResponse } from "node:http"

/**
 * One recorded call against the mock endpoint. Everything the extension sends
 * is captured so specs can assert request shape (model, streaming flag, body).
 */
export interface MockRequestRecord {
  method: string
  url: string
  headers: Record<string, string | string[] | undefined>
  /** Parsed JSON body; the raw body is kept when JSON parsing fails. */
  body: unknown
}

export interface MockLLMServer {
  /** Root URL of the server, e.g. http://127.0.0.1:43210/v1 */
  baseURL: string
  requests: MockRequestRecord[]
  /** Number of /v1/chat/completions calls received so far. */
  chatCompletionsCount(): number
  /** Chat-completions requests whose parsed body.model === "mock-model". */
  chatCompletionsForModel(model: string): MockRequestRecord[]
  close(): Promise<void>
}

export const MOCK_REPLY_PREFIX = "MOCK_REPLY"

/**
 * The separator the extension's batch translator joins inputs with and expects
 * back in the output (see `BATCH_SEPARATOR` in src/utils/constants/prompt.ts).
 */
const BATCH_SEPARATOR_LINE = "\n\n%%\n\n"

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = []
    req.on("data", (chunk: Buffer) => chunks.push(chunk))
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8")
      if (!raw) {
        resolve(undefined)
        return
      }
      try {
        resolve(JSON.parse(raw))
      } catch {
        resolve(raw)
      }
    })
    req.on("error", () => resolve(undefined))
  })
}

/** Deterministic reply text for one completion, numbered by call order. */
function buildReply(callIndex: number, requestRecord: MockRequestRecord): string {
  const body = requestRecord.body as { messages?: { content?: string }[] } | undefined
  const lastUserMessage = [...(body?.messages ?? [])]
    .reverse()
    .find((message) => message?.content && typeof message.content === "string")
  const content = lastUserMessage?.content ?? ""

  // Batch translation joins several paragraphs with standalone `%%` lines and
  // requires the answer to repeat the same separator structure. The mock does
  // not need to translate — it emits one marker per input segment, in order.
  const inputSegments = content
    .split(BATCH_SEPARATOR_LINE)
    .filter((segment) => segment.trim() !== "")
  const segmentCount = Math.max(1, inputSegments.length)
  const markers = Array.from(
    { length: segmentCount },
    (_, index) => `${MOCK_REPLY_PREFIX}_${callIndex}_${index + 1}`,
  )
  return markers.join(BATCH_SEPARATOR_LINE)
}

function sendJson(res: ServerResponse, statusCode: number, value: unknown): void {
  const payload = JSON.stringify(value)
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
  })
  res.end(payload)
}

function sendSse(res: ServerResponse, chunks: Array<Record<string, unknown>>): void {
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
  })
  for (const chunk of chunks) {
    res.write(`data: ${JSON.stringify(chunk)}\n\n`)
  }
  // Playwright/CDP-driven page loads abort long-lived streams when the page
  // navigates; the client-side `ai` SDK stops reading after `[DONE]`.
  res.write("data: [DONE]\n\n")
  res.end()
}

export function startMockLLMServer(): Promise<MockLLMServer> {
  let callIndex = 0
  const requests: MockRequestRecord[] = []

  const server = createServer((req, res) => {
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Authorization, Content-Type",
      })
      res.end()
      return
    }

    const record: MockRequestRecord = {
      method: req.method ?? "GET",
      url: req.url ?? "/",
      headers: req.headers,
      body: undefined,
    }
    requests.push(record)

    void readJsonBody(req).then((body) => {
      record.body = body

      const route = new URL(req.url ?? "/", "http://127.0.0.1")
      if (req.method === "GET" && route.pathname === "/v1/models") {
        sendJson(res, 200, {
          object: "list",
          data: [{ id: "mock-model", object: "model", owned_by: "mock" }],
        })
        return
      }

      if (req.method === "POST" && route.pathname === "/v1/chat/completions") {
        const bodyRecord = body as { model?: string; stream?: boolean } | undefined
        const model = bodyRecord?.model ?? "unknown"
        const stream = bodyRecord?.stream === true
        callIndex += 1
        const reply = buildReply(callIndex, record)

        if (stream) {
          // One SSE chunk per reply segment, then a finishing chunk with stop.
          const segments = reply.split(BATCH_SEPARATOR_LINE)
          const chunks: Array<Record<string, unknown>> = segments.map((segment) => ({
            id: `chatcmpl-mock-${callIndex}`,
            object: "chat.completion.chunk",
            created: Math.floor(Date.now() / 1000),
            model,
            choices: [
              {
                index: 0,
                delta: { role: "assistant", content: segment },
                finish_reason: null,
              },
            ],
          }))
          chunks.push({
            id: `chatcmpl-mock-${callIndex}`,
            object: "chat.completion.chunk",
            created: Math.floor(Date.now() / 1000),
            model,
            choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
          })
          sendSse(res, chunks)
          return
        }

        sendJson(res, 200, {
          id: `chatcmpl-mock-${callIndex}`,
          object: "chat.completion",
          created: Math.floor(Date.now() / 1000),
          model,
          choices: [
            {
              index: 0,
              message: { role: "assistant", content: reply },
              finish_reason: "stop",
            },
          ],
          usage: { prompt_tokens: 8, completion_tokens: 4, total_tokens: 12 },
        })
        return
      }

      sendJson(res, 404, {
        error: { type: "not_found", message: `No route for ${req.method} ${route.pathname}` },
      })
    })
  })

  return new Promise((resolve, reject) => {
    server.once("error", reject)
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo
      const api: MockLLMServer = {
        baseURL: `http://127.0.0.1:${port}/v1`,
        requests,
        chatCompletionsCount() {
          return requests.filter(
            (request) =>
              request.method === "POST" &&
              new URL(request.url, "http://127.0.0.1").pathname === "/v1/chat/completions",
          ).length
        },
        chatCompletionsForModel(model) {
          return requests.filter((request) => {
            if (request.method !== "POST") return false
            const pathname = new URL(request.url, "http://127.0.0.1").pathname
            if (pathname !== "/v1/chat/completions") return false
            const body = request.body as { model?: string } | undefined
            return body?.model === model
          })
        },
        close() {
          return new Promise((resolveClose) => server.close(() => resolveClose()))
        },
      }
      resolve(api)
    })
  })
}
