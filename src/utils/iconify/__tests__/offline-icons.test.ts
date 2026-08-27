import { readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { CURATED_ICON_OPTIONS } from "@/entrypoints/options/pages/custom-actions/action-config-form/icon-field-options"
import {
  OFFLINE_ICONS,
  OFFLINE_ICON_NAMES,
} from "@/utils/iconify/generated-icons"

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..")
const SRC_DIR = join(ROOT_DIR, "src")

const { setFetchMock, addIconMock } = vi.hoisted(() => ({
  setFetchMock: vi.fn<(...args: any[]) => any>(),
  addIconMock: vi.fn<(...args: any[]) => any>(),
}))

vi.mock("@iconify/react", () => ({
  addIcon: addIconMock,
  _api: {
    setFetch: setFetchMock,
  },
}))

function collectSourceFiles(dir: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(dir)) {
    const entryPath = join(dir, entry)
    if (statSync(entryPath).isDirectory()) {
      files.push(...collectSourceFiles(entryPath))
    } else if (entry.endsWith(".ts") || entry.endsWith(".tsx")) {
      files.push(entryPath)
    }
  }
  return files
}

/** Every static icon string literal (`icon="..."` / `icon={...}`) in src. */
function collectStaticIconNames(): string[] {
  const names: string[] = []
  for (const file of collectSourceFiles(SRC_DIR)) {
    const content = readFileSync(file, "utf8")
    for (const match of content.matchAll(/icon="([^"]+)"/g)) {
      const value = match[1]!
      if (value.includes(":")) names.push(value)
    }
    for (const match of content.matchAll(/icon=\{([^}]*)\}/g)) {
      for (const literal of match[1]!.matchAll(/"([^"]+)"/g)) {
        if (literal[1]!.includes(":")) names.push(literal[1]!)
      }
    }
  }
  return names
}

describe("offline icon SSOT", () => {
  it("whitelists every static icon literal as a tabler offline icon", () => {
    const staticNames = collectStaticIconNames()

    expect(staticNames.length).toBeGreaterThan(0)

    for (const name of staticNames) {
      expect(name.startsWith("tabler:")).toBe(true)
      expect(OFFLINE_ICON_NAMES.has(name)).toBe(true)
    }
  })

  it("includes every curated icon option in the offline whitelist", () => {
    for (const icon of CURATED_ICON_OPTIONS) {
      expect(OFFLINE_ICON_NAMES.has(icon)).toBe(true)
    }
  })

  it("generates non-empty icon data for every whitelisted name", () => {
    for (const name of OFFLINE_ICON_NAMES) {
      expect(OFFLINE_ICONS[name]).toBeDefined()
    }
  })
})

describe("registerOfflineIcons", () => {
  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
  })

  it("registers all offline icons and the rejecting fetch stub exactly once", async () => {
    const { registerOfflineIcons } = await import("@/utils/iconify/offline")

    registerOfflineIcons()
    registerOfflineIcons()

    expect(setFetchMock).toHaveBeenCalledTimes(1)
    expect(addIconMock).toHaveBeenCalledTimes(OFFLINE_ICON_NAMES.size)
    for (const name of OFFLINE_ICON_NAMES) {
      expect(addIconMock).toHaveBeenCalledWith(name, OFFLINE_ICONS[name])
    }
  })

  it("installs a fetch stub that rejects every Iconify API query", async () => {
    const { registerOfflineIcons } = await import("@/utils/iconify/offline")

    registerOfflineIcons()

    const offlineFetch = setFetchMock.mock.calls[0]![0] as typeof fetch
    await expect(offlineFetch("https://api.iconify.design/tabler.json?icons=sparkles")).rejects.toThrow(
      "iconify API disabled",
    )
  })

  it("accepts only whitelisted offline icon names", async () => {
    const { isOfflineIconName } = await import("@/utils/iconify/offline")

    expect(isOfflineIconName("tabler:book-2")).toBe(true)
    expect(isOfflineIconName("logos:discord-icon")).toBe(false)
    expect(isOfflineIconName("not-an-icon")).toBe(false)
  })
})
