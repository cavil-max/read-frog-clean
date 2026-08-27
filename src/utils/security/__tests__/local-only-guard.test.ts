import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

const SRC_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..")
const SOURCE_DIR = join(SRC_DIR, "src")

const CODE_FILE_EXTENSIONS = new Set(["ts", "tsx"])
const FORBIDDEN_CODE_TOKENS = [
  "better-auth",
  "@orpc",
  "@read-frog/api-contract",
  "google-drive",
  // Iconify remote API transport and its generic background proxy: the runtime
  // is converged to two egress forms only (loopback model requests + page-side
  // subtitle fetches), so both transports must be gone from src.
  "setFetch",
  "backgroundFetch",
]
const FORBIDDEN_PACKAGE_DEPENDENCIES = [
  "@orpc/client",
  "@orpc/tanstack-query",
  "@read-frog/api-contract",
  "better-auth",
  "posthog-js",
]
const FORBIDDEN_DIRECTORIES = [
  join("src", "utils", "auth"),
  join("src", "utils", "google-drive"),
  join("src", "utils", "orpc"),
]

// This very test file is allowed to mention the forbidden tokens (it asserts
// their absence everywhere else), so it is excluded from the scans below.
const SELF_RELATIVE_PATH = "utils/security/__tests__/local-only-guard.test.ts"

// The offline icon stub is the single allowed location for the `setFetch` token:
// it installs an explicitly-offline fetch that rejects every Iconify API query,
// so the term legitimately appears exactly there and nowhere else in src.
const OFFLINE_ICONS_ALLOWLIST_PATH = "utils/iconify/offline.ts"

/**
 * URLs that carry user data to a third party must never exist in the source
 * tree. Loopback `http://localhost|127.0.0.1|::1` literals are the point of
 * the extension (`openai-compatible` baseURL), so they are exempt.
 *
 * Everything else is allowlisted for one of these reasons:
 * - `*.test.ts`/`*.test.tsx` fixtures: they simulate third-party URLs as *input*
 *   to unit tests (site rules, iframe placement, URL parsing, provider mocks)
 *   and never fetch them;
 * - the product's own website / documentation links (readfrog.app) and neutral
 *   tooling/doc URLs (github, x/com, discord, w3.org, store/review links) that
 *   render as anchors and never receive user data;
 * - files prefixed `utils/config/__tests__/example/` and
 *   `utils/config/(__tests__/)?migration-scripts/` — the frozen config-schema
 *   history and its scripts, which by design document the pre-M4 provider
 *   world (incl. legacy provider base URLs) and never run against user data.
 */
const URL_LITERAL_PREFIX_ALLOWLIST = [
  "utils/config/__tests__/example/",
  "utils/config/__tests__/migration-scripts/",
  "utils/config/migration-scripts/",
]

const ALLOWLISTED_URL_LITERAL_FILES = new Set([
  // Guard test self: asserts these very patterns.
  "utils/security/__tests__/local-only-guard.test.ts",
  // Offline icon stub: rejects Iconify API requests by design; exempt so the
  // token/URL scans do not flag it.
  OFFLINE_ICONS_ALLOWLIST_PATH,
])

/**
 * Hosts whose literals are exempt (see file-level comment above). A host in
 * this set never names an endpoint that receives user data.
 */
const SAFE_URL_HOSTS = new Set([
  // Checked against exact host and against the domain suffix below.
  "example",
  "example.com",
  "example.org",
  "example.net",
  "example.test",
  // The product's own website and neutral documentation/tooling links.
  "readfrog.app",
  "www.readfrog.app",
  "github.com",
  "gist.github.com",
  "x.com",
  "www.x.com",
  "discord.com",
  "discord.gg",
  "ai-sdk.dev",
  "store.steampowered.com",
  "steampowered.com",
  "www.youtube.com",
  "youtube.com",
  "microsoftedge.microsoft.com",
  "chromewebstore.google.com",
  "bugzilla.mozilla.org",
  "apps.microsoft.com",
  "registry.npmmirror.com",
  "www.w3.org",
  "developer.android.com",
  "en.wikipedia.org",
  "manpages.ubuntu.com",
  "www.npmjs.com",
  "www.economist.com",
])

/** Subdomains of these bases are treated as safe too (e.g. api.example.com). */
const SAFE_URL_HOST_SUFFIXES = [
  ".example.com",
  ".example.org",
  ".example.net",
  ".example.test",
  ".example",
]

const URL_LITERAL_PATTERN = /https?:\/\/[^\s"'`,)]+/g

const HOSTNAME_PATTERN = /^[a-z0-9.-]+$/i

function isSafeHost(hostname: string): boolean {
  if (SAFE_URL_HOSTS.has(hostname)) return true
  return SAFE_URL_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
}

/** Returns every non-loopback, non-exempt http(s) URL literal found in the text. */
function extractForbiddenURLs(content: string): string[] {
  const urls: string[] = []
  for (const match of content.matchAll(URL_LITERAL_PATTERN)) {
    const candidate = match[0].replace(/[.,;:!?)\]}]$/, "")
    let hostname: string
    try {
      hostname = new URL(candidate).hostname.replace(/^\[|\]$/g, "")
    } catch {
      continue
    }
    // Template literals / dynamic hosts (`https://${host}/...`) are not fixed
    // endpoints — nothing static to pin on.
    if (!HOSTNAME_PATTERN.test(hostname)) continue
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") continue
    if (isSafeHost(hostname)) continue
    urls.push(candidate)
  }
  return urls
}

function collectSourceFiles(dir: string): string[] {
  const files: string[] = []

  for (const entry of readdirSync(dir)) {
    const entryPath = join(dir, entry)
    if (statSync(entryPath).isDirectory()) {
      files.push(...collectSourceFiles(entryPath))
    } else if (CODE_FILE_EXTENSIONS.has(entry.split(".").pop() ?? "")) {
      files.push(entryPath)
    }
  }

  return files
}

describe("local-only architecture guard", () => {
  it("keeps telemetry (posthog) out of the source tree", () => {
    const offenders = collectSourceFiles(SOURCE_DIR).filter((file) => {
      const relativePath = file.slice(SOURCE_DIR.length + 1)
      if (relativePath === SELF_RELATIVE_PATH) return false
      return readFileSync(file, "utf8").toLowerCase().includes("posthog")
    })

    expect(offenders.map((file) => file.slice(SOURCE_DIR.length + 1))).toEqual([])
  })

  it("keeps cloud account/remote-call references out of the source tree", () => {
    const offenders = collectSourceFiles(SOURCE_DIR).filter((file) => {
      const relativePath = file.slice(SOURCE_DIR.length + 1)
      // Test fixtures may mention the banned terms as *input* to unit tests
      // (e.g. the icon tests stub the offline iconify transport via
      // `setFetch`); the term scan of scripts/check-local-only.mjs uses the
      // same exemption policy, so both guards stay in sync. Runtime code is
      // still fully covered.
      if (
        ALLOWLISTED_URL_LITERAL_FILES.has(relativePath) ||
        URL_LITERAL_PREFIX_ALLOWLIST.some((prefix) => relativePath.startsWith(prefix)) ||
        relativePath.endsWith(".test.ts") ||
        relativePath.endsWith(".test.tsx")
      ) {
        return false
      }
      const content = readFileSync(file, "utf8")
      return FORBIDDEN_CODE_TOKENS.some((token) => content.includes(token))
    })

    expect(offenders.map((file) => file.slice(SOURCE_DIR.length + 1))).toEqual([])
  })

  it("keeps non-loopback URL literals out of the source tree", () => {
    const offenders: Array<{ file: string; urls: string[] }> = []
    for (const file of collectSourceFiles(SOURCE_DIR)) {
      const relativePath = file.slice(SOURCE_DIR.length + 1)
      if (
        ALLOWLISTED_URL_LITERAL_FILES.has(relativePath) ||
        URL_LITERAL_PREFIX_ALLOWLIST.some((prefix) => relativePath.startsWith(prefix))
      ) {
        continue
      }
      // Test fixtures pass URL strings to unit tests (site rules, iframe
      // placement, URL parsing, provider mocks); they never fetch them.
      if (relativePath.endsWith(".test.ts") || relativePath.endsWith(".test.tsx")) {
        continue
      }
      const urls = extractForbiddenURLs(readFileSync(file, "utf8"))
      if (urls.length > 0) {
        offenders.push({ file: relativePath, urls })
      }
    }

    expect(offenders).toEqual([])
  })

  it("removes cloud sync directories", () => {
    const existing = FORBIDDEN_DIRECTORIES.filter((dir) => existsSync(join(SRC_DIR, dir)))

    expect(existing).toEqual([])
  })

  it("removes telemetry/cloud dependencies from package.json", () => {
    const packageJson = JSON.parse(readFileSync(join(SRC_DIR, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>
    }
    const dependencies = packageJson.dependencies ?? {}

    const present = FORBIDDEN_PACKAGE_DEPENDENCIES.filter(
      (name) => dependencies[name] !== undefined,
    )
    expect(present).toEqual([])
  })
})
