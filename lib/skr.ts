// .skr names (Seeker's AllDomains names) so people are heard by name, not by 44 characters.
// Names live on mainnet whatever cluster the app uses; these are read-only lookups.

import { getPrimarySkrDomain, normalizeSkrName, resolveSkrDomain } from '@solana-mobile/skr-domain'
import { address, createSolanaRpc } from '@solana/kit'
import { AppConfig } from '@/constants/app-config'

const rpc = createSolanaRpc(AppConfig.mainnetRpcUrl)
const reverseCache = new Map<string, string | null>()

/** "dana.skr", "Dana.skr" or "dana skr" (as speech recognition writes it) to a canonical name, or null. */
export function asSkrName(text: string): string | null {
  const cleaned = text
    .trim()
    .toLowerCase()
    .replace(/\s+dot\s+/g, '.')
    .replace(/\s+skr$/, '.skr')
  if (!cleaned.endsWith('.skr')) return null
  try {
    return `${normalizeSkrName(cleaned)}.skr`
  } catch {
    return null
  }
}

/** The wallet a .skr name points to, or null when it is unregistered or expired. */
export async function resolveSkr(name: string): Promise<string | null> {
  const domain = await resolveSkrDomain(rpc, name)
  return domain ? String(domain.owner) : null
}

/** The .skr name an address goes by, or null. Cached for the session. */
export async function skrNameOf(owner: string): Promise<string | null> {
  if (reverseCache.has(owner)) return reverseCache.get(owner) ?? null
  try {
    const name = await getPrimarySkrDomain(rpc, address(owner))
    reverseCache.set(owner, name)
    return name
  } catch {
    return null
  }
}
