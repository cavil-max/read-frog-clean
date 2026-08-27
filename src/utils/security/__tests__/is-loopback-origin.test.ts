import { describe, expect, it } from "vitest"
import { isLoopbackOrigin } from "../is-loopback-origin"

describe("isLoopbackOrigin", () => {
  it("accepts 127.0.0.1 with port and path", () => {
    expect(isLoopbackOrigin("http://127.0.0.1:11434/v1")).toBe(true)
  })

  it("accepts localhost with port", () => {
    expect(isLoopbackOrigin("http://localhost:1234/v1")).toBe(true)
  })

  it("accepts https localhost", () => {
    expect(isLoopbackOrigin("https://localhost:8443/v1")).toBe(true)
  })

  it("accepts IPv6 loopback", () => {
    expect(isLoopbackOrigin("http://[::1]:8080/v1")).toBe(true)
  })

  it("rejects public hosts", () => {
    expect(isLoopbackOrigin("https://api.openai.com/v1")).toBe(false)
  })

  it("rejects private LAN addresses (hard isolation is machine-local only)", () => {
    expect(isLoopbackOrigin("http://192.168.1.5:11434/v1")).toBe(false)
  })

  it("rejects lookalike hosts", () => {
    expect(isLoopbackOrigin("http://localhost.evil.com/v1")).toBe(false)
  })

  it("rejects empty and malformed input", () => {
    expect(isLoopbackOrigin("")).toBe(false)
    expect(isLoopbackOrigin("not a url")).toBe(false)
  })

  it("rejects non-http(s) schemes", () => {
    expect(isLoopbackOrigin("ftp://127.0.0.1/x")).toBe(false)
  })
})
