// "Is this token safe?" answered from CoinGecko's onchain token data (GeckoTerminal): who can
// mint or freeze it, how concentrated the holders are, how much liquidity there is to sell
// into, and GeckoTerminal's own trust score. The answer names its reasons; it never claims a
// token is safe, only which warning signs were or were not found.

import { formatUsd, spokenUsd } from '@/lib/format'

export interface SafetyFacts {
  name: string
  symbol: string
  coingeckoId: string | null
  gtScore: number | null
  gtVerified: boolean
  mintAuthority: boolean | null
  freezeAuthority: boolean | null
  honeypot: boolean | null
  holders: number | null
  /** Share of supply held by the top 10 wallets, in percent. */
  top10Pct: number | null
  /** Share held by the deployer, in percent. */
  developerPct: number | null
  /** USD liquidity across the token's pools. */
  liquidityUsd: number | null
}

export type SafetyLevel = 'few warning signs' | 'some warning signs' | 'serious warning signs' | 'not enough data'

export interface SafetyReport {
  level: SafetyLevel
  /** Reasons, most serious first. */
  reasons: string[]
  /** The serious reasons on their own, and the milder ones. */
  serious: string[]
  caution: string[]
  /** Neutral facts that are not warnings. */
  facts: string[]
  /** What the data does not say. Missing data is never read as good news. */
  unknowns: string[]
  spoken: string
}

/** Issuers of these stablecoins hold mint and freeze rights by design. */
const REGULATED_STABLECOINS = new Set(['usd-coin', 'tether', 'paypal-usd', 'euro-coin', 'first-digital-usd'])

function bool(value: unknown): boolean | null {
  if (value === true || value === 'yes') return true
  if (value === false || value === 'no') return false
  return null
}

function num(value: unknown): number | null {
  const parsed = typeof value === 'string' ? Number(value) : typeof value === 'number' ? value : NaN
  return Number.isFinite(parsed) ? parsed : null
}

/** Facts from `/onchain/networks/solana/tokens/{address}/info` and `/onchain/networks/solana/tokens/{address}`. */
export function safetyFacts(info: unknown, token: unknown): SafetyFacts {
  const a = ((info as { data?: { attributes?: Record<string, unknown> } })?.data?.attributes ?? {}) as Record<
    string,
    unknown
  >
  const t = ((token as { data?: { attributes?: Record<string, unknown> } })?.data?.attributes ?? {}) as Record<
    string,
    unknown
  >
  const holders = (a.holders ?? {}) as { count?: unknown; distribution_percentage?: Record<string, unknown> }
  return {
    name: String(a.name ?? t.name ?? 'This token'),
    symbol: String(a.symbol ?? t.symbol ?? ''),
    coingeckoId: typeof a.coingecko_coin_id === 'string' ? a.coingecko_coin_id : null,
    gtScore: num(a.gt_score),
    gtVerified: a.gt_verified === true,
    mintAuthority: bool(a.mint_authority),
    freezeAuthority: bool(a.freeze_authority),
    honeypot: bool(a.is_honeypot),
    holders: num(holders.count),
    top10Pct: num(holders.distribution_percentage?.top_10),
    developerPct: num(a.developer_holding_percentage),
    liquidityUsd: num(t.total_reserve_in_usd),
  }
}

export function assessSafety(facts: SafetyFacts): SafetyReport {
  const serious: string[] = []
  const caution: string[] = []
  const notes: string[] = []
  const stablecoin = facts.coingeckoId !== null && REGULATED_STABLECOINS.has(facts.coingeckoId)

  if (facts.honeypot === true) serious.push('It is flagged as a honeypot: buyers may not be able to sell.')
  if (facts.mintAuthority === true) {
    if (stablecoin) notes.push('The issuer can mint more, as is normal for a regulated stablecoin.')
    else serious.push('Someone can still mint more of it, which can dilute holders.')
  }
  if (facts.freezeAuthority === true) {
    if (stablecoin) notes.push('The issuer can freeze accounts, as is normal for a regulated stablecoin.')
    else serious.push('Someone can freeze holders’ tokens.')
  }
  if (facts.liquidityUsd !== null) {
    if (facts.liquidityUsd < 10_000) {
      serious.push(
        `Liquidity is very thin, about ${spokenUsd(facts.liquidityUsd)}: selling even a little moves the price.`,
      )
    } else if (facts.liquidityUsd < 100_000) {
      caution.push(`Liquidity is low, about ${spokenUsd(facts.liquidityUsd)}.`)
    } else {
      notes.push(`Liquidity is about ${spokenUsd(facts.liquidityUsd)}.`)
    }
  }
  if (facts.top10Pct !== null) {
    const share = Math.round(facts.top10Pct)
    if (facts.top10Pct >= 80) serious.push(`The top 10 holders own ${share} percent of the supply.`)
    else if (facts.top10Pct >= 50) caution.push(`The top 10 holders own ${share} percent of the supply.`)
    else notes.push(`The top 10 holders own ${share} percent of the supply.`)
  }
  if (facts.developerPct !== null && facts.developerPct >= 10) {
    caution.push(`The creator still holds ${Math.round(facts.developerPct)} percent.`)
  }
  if (facts.gtScore !== null) {
    const score = Math.round(facts.gtScore)
    if (score < 30) serious.push(`GeckoTerminal's trust score is low: ${score} out of 100.`)
    else if (score < 60) caution.push(`GeckoTerminal's trust score is ${score} out of 100.`)
    else notes.push(`GeckoTerminal's trust score is ${score} out of 100.`)
  }
  if (facts.gtVerified) notes.push('Its details are verified on GeckoTerminal.')
  if (facts.mintAuthority === false && facts.freezeAuthority === false) {
    notes.push('No one can mint more or freeze tokens.')
  }
  if (facts.holders !== null) notes.push(`It has about ${Math.round(facts.holders).toLocaleString('en-US')} holders.`)

  const known = [facts.mintAuthority, facts.freezeAuthority, facts.liquidityUsd, facts.top10Pct, facts.gtScore].filter(
    (value) => value !== null,
  ).length
  const unknowns: string[] = []
  if (facts.mintAuthority === null) unknowns.push('whether more of it can be minted')
  if (facts.freezeAuthority === null) unknowns.push('whether holders’ tokens can be frozen')
  if (facts.honeypot === null) unknowns.push('whether it is a honeypot')
  if (facts.top10Pct === null) unknowns.push('how concentrated its holders are')
  if (facts.liquidityUsd === null) unknowns.push('how much liquidity it has')
  const level: SafetyLevel = serious.length
    ? 'serious warning signs'
    : caution.length
      ? 'some warning signs'
      : known >= 2
        ? 'few warning signs'
        : 'not enough data'

  // "POPCAT, POPCAT" says the same word twice; name it once when name and symbol match.
  const label =
    facts.symbol && facts.symbol.toLowerCase() !== facts.name.toLowerCase()
      ? `${facts.name}, ${facts.symbol}`
      : facts.name
  const spoken = [
    `${label}: ${level}.`,
    ...serious,
    ...caution,
    ...notes,
    ...(unknowns.length ? [`Not known: ${listOf(unknowns)}.`] : []),
    'This is a summary of public data, not advice.',
  ].join(' ')
  return { level, reasons: [...serious, ...caution], serious, caution, facts: notes, unknowns, spoken }
}

/** "a", "a and b", "a, b and c". */
function listOf(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

/** One-line liquidity text for display. */
export function liquidityLabel(value: number | null): string {
  return value === null ? 'unknown' : formatUsd(value)
}
