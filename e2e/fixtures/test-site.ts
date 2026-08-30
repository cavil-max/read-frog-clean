import type { AddressInfo } from "node:net"
import { createServer, type IncomingMessage, type ServerResponse } from "node:http"

export interface TestSite {
  url: string
  close(): Promise<void>
}

const PARAGRAPHS = [
  "The quick brown fox jumps over the lazy dog while the morning sun rises slowly over the distant hills.",
  "A library is a growing organism that never stops changing, much like the people who use its quiet rooms.",
  "Learning a foreign language opens doors to new friendships, unexpected careers, and entirely different ways of thinking.",
  "Every great journey begins with a single deliberate step taken in the direction of the horizon.",
  "Good books do not merely entertain; they quietly reshape the way their readers see the world around them.",
].map((text, index) => `<p data-para="${index + 1}">${text}</p>`)

// An English-only test page. No external resources: favicon is a data URI so
// the browser never hits the network for it (keeps console error collection clean).
const HTML = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Read Frog E2E Test Site</title>
    <link rel="icon" href="data:," />
    <style>
      body { font-family: sans-serif; max-width: 720px; margin: 0 auto; padding: 24px; }
      p { line-height: 1.6; margin: 12px 0; }
      h1 { font-size: 1.4rem; }
    </style>
  </head>
  <body>
    <h1 data-testid="site-title">Read Frog E2E Test Site</h1>
    ${PARAGRAPHS.join("\n    ")}
  </body>
</html>`

export function startTestSite(): Promise<TestSite> {
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" })
      res.end(HTML)
      return
    }
    res.writeHead(404)
    res.end()
  })

  return new Promise((resolve, reject) => {
    server.once("error", reject)
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo
      resolve({
        url: `http://127.0.0.1:${port}/`,
        close: () => new Promise((resolveClose) => server.close(() => resolveClose())),
      })
    })
  })
}
