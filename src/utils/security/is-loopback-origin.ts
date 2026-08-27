const LOOPBACK_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]", "::1"])

/**
 * Whether a URL points at the local machine (loopback), and only the local machine.
 * The hard-isolation invariant: provider traffic may never leave the device, so
 * private LAN ranges (192.168.x.x, 10.x.x.x, ...) are deliberately rejected.
 */
export function isLoopbackOrigin(input: string): boolean {
  let url: URL
  try {
    url = new URL(input)
  } catch {
    return false
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return false
  }

  return LOOPBACK_HOSTNAMES.has(url.hostname.toLowerCase())
}
