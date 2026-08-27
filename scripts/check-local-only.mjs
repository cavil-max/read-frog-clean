#!/usr/bin/env node
/**
 * Local-only hardening scan (design doc `02-本地化改造设计.md` DoD item 4).
 *
 * CLI mirror of the in-repo guard test (`src/utils/security/__tests__/local-only-guard.test.ts`)
 * plus stronger dependency checks. Exit 0 = clean, 1 = violations.
 *
 * Policy (identical to the guard test):
 *  - test fixtures and frozen migration history may reference legacy providers
 *    as *input* (they never fetch), so `.test.ts/.tsx` and the
 *    `utils/config/(__tests__/)?(example|migration-scripts)/` trees are exempt
 *    from term/URL checks;
 *  - loopback hosts and documented safe hosts (docs/anchors) are exempt from
 *    URL checks.
 */
import { readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const SRC = join(ROOT, "src")

/** Dependencies that must never appear in package.json. */
const BANNED_DEPS = [
  "posthog-js",
  "better-auth",
  "@orpc/client",
  "@orpc/tanstack-query",
  "@read-frog/api-contract",
  "ai-sdk-ollama",
]
/** Cloud @ai-sdk/* provider packages (openai-compatible is the only allowed one). */
const BANNED_AI_SDK_PREFIX = "@ai-sdk/"
const ALLOWED_AI_SDK = "@ai-sdk/openai-compatible"

/** Cloud-code terms that must not exist outside exempt fixtures. */
const BANNED_CODE_TERMS = [
  "better-auth",
  "@orpc",
  "@read-frog/api-contract",
  "google-drive",
  "posthog",
  "api.readfrog.app",
  "read-frog-free-ai",
  "read-frog-advance-ai",
  "hostedAi",
  "microsoft-translate",
  "google-translate",
  "deeplx",
  "open-responses",
  "setFetch",
  "backgroundFetch",
]

/** Files exempt from term/URL checks (mirrors the guard test). */
const FILE_PREFIX_ALLOWLIST = [
  "utils/config/__tests__/example/",
  "utils/config/__tests__/migration-scripts/",
  "utils/config/migration-scripts/",
]
const FILE_ALLOWLIST = new Set([
  "utils/security/__tests__/local-only-guard.test.ts",
  // Offline icon stub: rejects Iconify API requests by design; exempt so the
  // term/URL scans do not flag it.
  "utils/iconify/offline.ts",
])

const SAFE_URL_HOSTS = new Set([
  "example",
  "example.com",
  "example.org",
  "example.net",
  "example.test",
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
const SAFE_URL_HOST_SUFFIXES = [
  ".example.com",
  ".example.org",
  ".example.net",
  ".example.test",
  ".example",
]

const CODE_EXTENSIONS = new Set([".ts", ".tsx"])

let violations = 0
function fail(message) {
  violations += 1
  console.error(`✗ ${message}`)
}

function walk(dir) {
  const out = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...walk(full))
    else out.push(full)
  }
  return out
}

function isExempt(rel) {
  return (
    FILE_ALLOWLIST.has(rel) ||
    FILE_PREFIX_ALLOWLIST.some((prefix) => rel.startsWith(prefix)) ||
    rel.endsWith(".test.ts") ||
    rel.endsWith(".test.tsx")
  )
}

function isSafeHost(hostname) {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    SAFE_URL_HOSTS.has(hostname) ||
    SAFE_URL_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  )
}

// 1. Banned dependencies
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"))
const deps = { ...pkg.dependencies, ...pkg.devDependencies }
for (const banned of BANNED_DEPS) {
  if (deps[banned]) fail(`banned dependency in package.json: ${banned}`)
}
for (const name of Object.keys(deps)) {
  if (name.startsWith(BANNED_AI_SDK_PREFIX) && name !== ALLOWED_AI_SDK) {
    fail(`banned @ai-sdk package in package.json: ${name}`)
  }
}

// 2. Banned code terms + 3. non-loopback URL literals
const urlPattern = /https?:\/\/[^\s"'`,)]+/g
for (const file of walk(SRC)) {
  if (!CODE_EXTENSIONS.has(file.slice(file.lastIndexOf(".")))) continue
  const rel = relative(SRC, file)
  if (isExempt(rel)) continue
  const content = readFileSync(file, "utf8")
  for (const term of BANNED_CODE_TERMS) {
    if (content.toLowerCase().includes(term.toLowerCase())) {
      fail(`banned term "${term}" in src/${rel}`)
    }
  }
  for (const match of content.matchAll(urlPattern)) {
    const candidate = match[0].replace(/[.,;:!?)\]}]$/, "")
    let hostname
    try {
      hostname = new URL(candidate).hostname.replace(/^\[|\]$/g, "")
    } catch {
      continue
    }
    if (!/^[a-z0-9.-]+$/i.test(hostname)) continue // dynamic/template host
    if (!isSafeHost(hostname)) fail(`non-safe URL literal "${candidate}" in src/${rel}`)
  }
}

if (violations > 0) {
  console.error(`\n${violations} violation(s) found.`)
  process.exit(1)
}

console.log(
  "✓ Local-only scan clean: no banned deps, no cloud code terms, no non-local URL literals.",
)
process.exit(0)
