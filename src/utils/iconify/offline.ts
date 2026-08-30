import { _api, addIcon } from "@iconify/react"
import { OFFLINE_ICONS, OFFLINE_ICON_NAMES } from "./generated-icons"

let isConfigured = false

/**
 * Registers the offline icon bundle and an explicitly-rejecting Iconify fetch
 * stub. Idempotent; safe to call from every entrypoint that renders <Icon>.
 */
export function registerOfflineIcons() {
  if (isConfigured) {
    return
  }

  for (const [name, icon] of Object.entries(OFFLINE_ICONS)) {
    addIcon(name, icon)
  }
  _api.setFetch(() => Promise.reject(new Error("iconify API disabled (local-only build)")))
  isConfigured = true
}

export function isOfflineIconName(name: string): boolean {
  return OFFLINE_ICON_NAMES.has(name)
}
