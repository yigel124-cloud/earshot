// Receiving: showing an address in a way that can be checked, and noticing when money arrives.
// A sighted user sees the balance change; Earshot says it, with what arrived and what it is
// worth, so nobody has to take a payer's word (or a screenshot) for it.

import { formatAmount, formatUsd, spokenClock, spokenUsd } from '@/lib/format'
import { LAMPORTS_PER_SOL } from '@/lib/presign'

/** An address in groups of four, easier to compare by eye at large sizes: "8uVu Uez2 AiRn …". */
export function groupAddress(address: string, size = 4): string {
  const groups: string[] = []
  for (let i = 0; i < address.length; i += size) groups.push(address.slice(i, i + size))
  return groups.join(' ')
}

export interface Arrival {
  lamports: number
  at: number
  /** What it was worth when it arrived, at the live SOL price; null without a price. */
  usd: number | null
  /** One line for the screen: "0.5 SOL, about $28.88, at 3:04 PM". */
  line: string
  spoken: string
}

/**
 * Compares two balance readings. Returns what arrived when the balance went up, or null when
 * it did not (including the first reading, when there is nothing to compare with).
 */
export function describeArrival(
  before: number | undefined,
  after: number | undefined,
  solPriceUsd: number | null,
  now: number = Date.now(),
): Arrival | null {
  if (before === undefined || after === undefined || !(after > before)) return null
  const lamports = after - before
  const sol = lamports / LAMPORTS_PER_SOL
  const usd = solPriceUsd !== null ? sol * solPriceUsd : null
  const amount = `${formatAmount(sol)} SOL`
  return {
    lamports,
    at: now,
    usd,
    line: `${amount}${usd !== null ? `, about ${formatUsd(usd)}` : ''}, at ${spokenClock(now, now)}`,
    spoken: `Received ${amount}${usd !== null ? `, worth about ${spokenUsd(usd)}` : ''}. Your balance is now ${formatAmount(after / LAMPORTS_PER_SOL, 4)} SOL.`,
  }
}
