import { describe, expect, it } from "vitest"
import {
  EXTENSION_PAGES_CONNECT_SOURCES,
  EXTENSION_PAGES_CSP,
  MANIFEST_PERMISSIONS,
} from "../manifest-policy"

describe("manifest-policy", () => {
  it("does not request cookie or identity permissions", () => {
    expect(MANIFEST_PERMISSIONS).not.toContain("cookies")
    expect(MANIFEST_PERMISSIONS).not.toContain("identity")
  })

  it("keeps the permissions the core local translation features need", () => {
    for (const required of [
      "storage",
      "tabs",
      "alarms",
      "contextMenus",
      "scripting",
      "webNavigation",
    ]) {
      expect(MANIFEST_PERMISSIONS).toContain(required)
    }
  })

  it("builds an extension-pages CSP whose connect-src only allows local origins", () => {
    expect(EXTENSION_PAGES_CSP).toContain("connect-src")
    expect(EXTENSION_PAGES_CSP).toContain("script-src 'self'")
    expect(EXTENSION_PAGES_CSP).toContain("object-src 'self'")
  })

  it("connect-src sources are restricted to self, inline schemes, and loopback", () => {
    for (const source of EXTENSION_PAGES_CONNECT_SOURCES) {
      const isSelf = source === "'self'"
      const isInline = source === "data:" || source === "blob:"
      const isLoopback = [
        "http://localhost:*",
        "http://127.0.0.1:*",
        "https://localhost:*",
        "https://127.0.0.1:*",
        "ws://localhost:*",
        "ws://127.0.0.1:*",
      ].includes(source)
      expect(isSelf || isInline || isLoopback, `source ${source} is not local`).toBe(true)
    }
    expect(EXTENSION_PAGES_CONNECT_SOURCES.length).toBeGreaterThan(0)
  })
})
