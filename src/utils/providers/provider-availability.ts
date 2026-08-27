import type { ProviderCapability } from "./provider-registry"
import type { ProvidersConfig } from "@/types/config/provider"
import { getProviderIdsForCapability } from "./provider-registry"

/**
 * The provider ids that can actually run this capability.
 *
 * Local-only world: every locally configured provider that is enabled and
 * capability-compatible is usable — there is no hosted account state to gate
 * on, so this is the plain capability id list.
 */
export function getUsableProviderIdsForCapability(
  capability: ProviderCapability,
  providersConfig: ProvidersConfig,
): string[] {
  return getProviderIdsForCapability(capability, providersConfig, { requireEnable: true })
}
