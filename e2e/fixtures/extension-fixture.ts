import { existsSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import {
  chromium,
  expect,
  test as base,
  type BrowserContext,
  type Page,
  type Worker,
} from "@playwright/test"
import { startMockLLMServer, type MockLLMServer } from "./mock-llm-server"
import { startTestSite, type TestSite } from "./test-site"

// Minimal ambient type for the `chrome.*` API used inside the service-worker
// evaluate scopes below — typed enough for what the fixture seeds.
export interface E2EChromeApi {
  storage: {
    local: {
      get(key: string): Promise<Record<string, unknown>>
      set(items: Record<string, unknown>): Promise<void>
    }
  }
}

declare const chrome: E2EChromeApi

export type TestFixtures = {
  extension: E2EContext
}

export interface CollectedIssue {
  kind: "page-error" | "page-console-error" | "worker-console-error" | "worker-error"
  source: string
  message: string
}

export type EntrypointName = "popup" | "options" | "sidepanel" | "translation-hub"

export interface E2EContext {
  /** The mock OpenAI-compatible endpoint (…/v1). */
  mock: MockLLMServer
  /** Static English test page. */
  site: TestSite
  /** The persistent extension browser context. */
  context: BrowserContext
  /** Background service worker of the loaded extension. */
  backgroundWorker: Worker
  /** Extension id derived from the service worker URL. */
  extensionId: string
  /** Errors observed anywhere in the extension lifecycle (pages + worker). */
  issues: CollectedIssue[]
  /** Open a URL in a tracked page (console/page errors collected). */
  openPage(url: string): Promise<Page>
  /** Open one of the built extension entry HTML files in a tab. */
  openExtensionEntry(entry: EntrypointName): Promise<Page>
  /**
   * Point the bundled openai-compatible provider at the mock endpoint, merging
   * onto whatever config the extension computed at install so every feature's
   * providerId reference stays valid.
   */
  seedProvider(): Promise<void>
  /** Run code in the extension's background service worker. */
  evaluateInServiceWorker<T>(fn: () => T): Promise<T>
  /** Assert no collected issue falls outside the documented benign noise. */
  assertNoErrors(): void
  close(): Promise<void>
}

export { expect }

const repoRoot = resolve(fileURLToPath(new URL("../../", import.meta.url)))
const extensionDir = join(repoRoot, ".output", "chrome-mv3")

/** Error-level output known to be harmless for these specs. */
const BENIGN_ERROR_PATTERNS: RegExp[] = [/net::ERR_FAILED/i, /Failed to load resource/i]

function isBenign(message: string): boolean {
  return BENIGN_ERROR_PATTERNS.some((pattern) => pattern.test(message))
}

export const test = base.extend<TestFixtures>({
  extension: async ({}, use) => {
    const extension = await launchExtension()
    await use(extension)
    await extension.close()
  },
})

async function launchExtension(): Promise<E2EContext> {
  const [mock, site] = await Promise.all([startMockLLMServer(), startTestSite()])
  const issues: CollectedIssue[] = []

  const userDataDir = mkdtempSync(join(tmpdir(), "read-frog-e2e-"))
  // The bundled chromium may link system NSS/NSPr/ALSA libs that this machine
  // lacks; point E2E_PW_LIBS at a directory containing libnss3.so to inject an
  // LD_LIBRARY_PATH (see e2e/README.md "Browser prerequisites").
  const libDir = process.env.E2E_PW_LIBS ?? ""
  const hasLibs = libDir !== "" && existsSync(join(libDir, "libnss3.so"))

  const context = await chromium.launchPersistentContext(join(userDataDir, "profile"), {
    channel: "chromium",
    headless: true,
    viewport: { width: 1280, height: 800 },
    ignoreDefaultArgs: [
      "--disable-extensions",
      "--disable-component-extensions-with-background-pages",
    ],
    args: [
      `--disable-extensions-except=${extensionDir}`,
      `--load-extension=${extensionDir}`,
      "--no-sandbox",
      "--disable-dev-shm-usage",
    ],
    env: {
      ...process.env,
      ...(hasLibs ? { LD_LIBRARY_PATH: libDir } : {}),
    },
  })

  const recordIssue = (issue: CollectedIssue) => {
    issues.push(issue)
  }
  const trackWorker = (worker: Worker) => {
    worker.on("console", (message) => {
      if (message.type() === "error") {
        recordIssue({ kind: "worker-console-error", source: worker.url(), message: message.text() })
      }
    })
  }
  const trackPage = (page: Page) => {
    page.on("console", (message) => {
      if (message.type() === "error") {
        recordIssue({ kind: "page-console-error", source: page.url(), message: message.text() })
      }
    })
    page.on("pageerror", (error: Error) => {
      recordIssue({ kind: "page-error", source: page.url(), message: error.message })
    })
  }
  context.on("serviceworker", trackWorker)
  context.on("page", trackPage)

  // The background service worker starts asynchronously with the extension.
  const backgroundWorker = await waitForServiceWorker(context)
  trackWorker(backgroundWorker)
  const extensionId = new URL(backgroundWorker.url()).host

  let closed = false

  const extension: E2EContext = {
    mock,
    site,
    context,
    backgroundWorker,
    extensionId,
    issues,

    async openPage(url) {
      const page = await context.newPage()
      trackPage(page)
      await page.goto(url, { waitUntil: "load" })
      return page
    },

    async openExtensionEntry(entry) {
      return extension.openPage(`chrome-extension://${extensionId}/${entry}.html`)
    },

    async seedProvider() {
      await extension.backgroundWorker.evaluate(async (mockBaseURL: string) => {
        // The background initializes the config asynchronously on install;
        // wait for it rather than racing the running test.
        const deadline = Date.now() + 10_000
        let stored = await chrome.storage.local.get("config")
        while (!stored.config && Date.now() < deadline) {
          await new Promise<void>((done) => setTimeout(done, 100))
          stored = await chrome.storage.local.get("config")
        }
        const config = stored.config
        if (!config) {
          throw new Error("No config found in chrome.storage.local — extension did not initialize")
        }
        const configObj = config as { providersConfig: Array<Record<string, unknown>> }
        const providersConfig = configObj.providersConfig.map((provider) =>
          provider.provider === "openai-compatible"
            ? {
                ...provider,
                enabled: true,
                baseURL: mockBaseURL,
                apiKey: "mock-api-key",
                model: {
                  model: "use-custom-model",
                  isCustomModel: true,
                  customModel: "mock-model",
                },
              }
            : provider,
        )
        await chrome.storage.local.set({ config: { ...config, providersConfig } })
        // Match the extension's own `config$` metadata so a service-worker
        // restart never re-runs schema migrations over the seeded value.
        const { config$: meta } = await chrome.storage.local.get("config$")
        await chrome.storage.local.set({
          config$: { ...(meta ?? {}), schemaVersion: 101 },
        })
        return true
      }, mock.baseURL)
      // Let storage.onChanged watchers (background queues, content atoms) run.
      await extension.backgroundWorker.evaluate(() => new Promise((r) => setTimeout(r, 500)))
    },

    evaluateInServiceWorker<T>(fn: () => T): Promise<T> {
      return extension.backgroundWorker.evaluate(fn)
    },

    assertNoErrors() {
      const unexpected = extension.issues.filter((issue) => !isBenign(issue.message))
      expect(
        unexpected,
        `Unexpected extension errors:\n${unexpected
          .map((issue) => `[${issue.kind}] ${issue.source}\n  ${issue.message}`)
          .join("\n")}`,
      ).toEqual([])
    },

    async close() {
      if (closed) return
      closed = true
      await context.close().catch(() => undefined)
      rmSync(userDataDir, { recursive: true, force: true })
      await mock.close()
      await site.close()
    },
  }

  return extension
}

async function waitForServiceWorker(context: BrowserContext): Promise<Worker> {
  const existing = context.serviceWorkers()
  if (existing.length > 0) {
    return existing[0]!
  }
  return context.waitForEvent("serviceworker", { timeout: 45_000 })
}
