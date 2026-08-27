/**
 * Manifest-level network policy for the local-only build.
 *
 * The extension keeps broad `host_permissions` (the all-origins wildcard) because
 * content-script injection into arbitrary frames (`scripting.executeScript`) and
 * the subtitle fetch proxy require it — that is a browser capability, not a data
 * path.
 *
 * Data-exfiltration is enforced at the application layer: the only AI provider
 * type that exists is `openai-compatible` whose baseURL is loopback-validated,
 * and all telemetry/cloud code has been removed. The CSP below adds the manifest
 * layer defense: extension pages may only connect to local origins.
 */

/** Permissions the local-only build actually uses. `cookies` and `identity` are deliberately absent. */
export const MANIFEST_PERMISSIONS = [
  "storage",
  "tabs",
  "alarms",
  "contextMenus",
  "scripting",
  "webNavigation",
] as const

/** Origins extension pages are allowed to reach via connect-src. */
export const EXTENSION_PAGES_CONNECT_SOURCES = [
  "'self'",
  "data:",
  "blob:",
  "http://localhost:*",
  "http://127.0.0.1:*",
  "https://localhost:*",
  "https://127.0.0.1:*",
  // WXT dev server HMR over loopback
  "ws://localhost:*",
  "ws://127.0.0.1:*",
] as const

export const EXTENSION_PAGES_CSP =
  `script-src 'self' 'wasm-unsafe-eval'; object-src 'self'; ` +
  `connect-src ${EXTENSION_PAGES_CONNECT_SOURCES.join(" ")};`
