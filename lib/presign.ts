// What Earshot says before the wallet is asked to sign a send, and what it says afterwards.
// A sighted user glances at a confirm screen; a screen reader user hears it once, in order,
// so the order matters: what, how much in both units, to whom, the fee, what is left, then
// anything that should make them stop.
//
// The checks here are the ones a listener cannot make by ear. Earshot reads only the last four
// characters of an address, so an address made to end like a contact's would sound right; the
// look-alike check catches that. A name inside a QR code is only what the code says about
// itself, so it is never read as if it were a saved contact.

import { spokenAddress, spokenAddressEnd } from '@/lib/address'
import { formatAmount, formatUsd, spokenClock, spokenUsd } from '@/lib/format'
import type { SignalId } from '@/lib/signals'

export const LAMPORTS_PER_SOL = 1_000_000_000
/** Below this an empty account cannot be created, so a send to a new address would fail. */
export const RENT_EXEMPT_MINIMUM_LAMPORTS = 890_880
/** A second send of the same amount to the same address inside this window is questioned. */
export const REPEAT_WINDOW_MS = 120_000

export interface KnownAddress {
  /** Contact name; absent for an address the user has only sent to. */
  name?: string
  address: string
}

export interface PresignInput {
  recipient: {
    address: string
    /** Name from the user's contacts. */
    contactName?: string
    /** .skr name the address owns. */
    skrName?: string
    /** What a scanned or pasted payment request calls itself. Unverified. */
    requestLabel?: string
  }
  amountLamports: number
  /** Live SOL price in USD from CoinGecko; null when it could not be fetched. */
  solPriceUsd: number | null
  /** When CoinGecko last updated that price, in milliseconds. */
  priceAt?: number | null
  feeLamports: number | null
  /** Sender's balance; null when unknown. */
  balanceLamports: number | null
  /** Recipient's current balance; 0 means the account does not exist yet. */
  recipientLamports: number | null
  /** The user has sent to this address before or saved it as a contact. */
  knownRecipient: boolean
  /** Contacts and addresses already sent to, for the look-alike check. */
  known?: KnownAddress[]
  /** The same amount went to this address moments ago. */
  repeatsRecentSend?: boolean
  /** The connected account's own address. */
  senderAddress: string
  /** Cluster name as it should be heard: "devnet". */
  cluster: string
  now?: number
}

export interface PresignLine {
  label: string
  value: string
}

export interface PresignWarning {
  /** `stop` blocks the send; `check` asks the user to double-check. */
  level: 'stop' | 'check'
  text: string
}

export interface PresignSummary {
  lines: PresignLine[]
  warnings: PresignWarning[]
  /** Everything above as one announcement, in reading order. */
  spoken: string
  canSend: boolean
  recipientName: string
}

export interface Lookalike extends KnownAddress {
  /** Which ends of the two addresses are the same. */
  match: 'start' | 'end' | 'both'
}

/**
 * A known address that begins or ends with the same four characters as `address` without
 * being it. People compare the ends of an address, and scammers make addresses to match.
 * An address that is itself known is trusted as it is.
 */
export function findLookalike(address: string, known: KnownAddress[]): Lookalike | null {
  if (known.some((entry) => entry.address === address)) return null
  for (const entry of known) {
    const start = entry.address.slice(0, 4) === address.slice(0, 4)
    const end = entry.address.slice(-4) === address.slice(-4)
    if (start || end) return { ...entry, match: start && end ? 'both' : end ? 'end' : 'start' }
  }
  return null
}

function lookalikeText(match: Lookalike['match'], whose: string): string {
  const how =
    match === 'both'
      ? 'starts and ends with the same characters as'
      : match === 'end'
        ? 'ends with the same four characters as'
        : 'starts with the same four characters as'
  return `This address ${how} ${whose}, but it is a different address. Look-alike addresses are a common scam, so Earshot will not send to it. If it really is new, save it as a contact first.`
}

export function buildPresignSummary(input: PresignInput): PresignSummary {
  const now = input.now ?? Date.now()
  const sol = input.amountLamports / LAMPORTS_PER_SOL
  const usd = input.solPriceUsd !== null ? sol * input.solPriceUsd : null
  const fee = input.feeLamports !== null ? input.feeLamports / LAMPORTS_PER_SOL : null
  const feeUsd = fee !== null && input.solPriceUsd !== null ? fee * input.solPriceUsd : null
  const named = input.recipient.contactName ?? input.recipient.skrName
  const recipientName = named ?? 'an address'
  const nameExtra = input.recipient.contactName && input.recipient.skrName ? ` (${input.recipient.skrName})` : ''
  // A saved or .skr name is checked by its last four characters. A bare address has no name to
  // lean on, so both ends are read.
  const addressSpoken = named ? spokenAddressEnd(input.recipient.address) : spokenAddress(input.recipient.address)
  const known = input.known ?? []

  const stops: string[] = []
  const checks: string[] = []
  if (input.amountLamports <= 0) stops.push('The amount must be more than zero.')
  if (input.balanceLamports !== null && input.amountLamports + (input.feeLamports ?? 5000) > input.balanceLamports) {
    stops.push(
      `Not enough SOL. Your balance is ${formatAmount(input.balanceLamports / LAMPORTS_PER_SOL)} SOL, which does not cover this amount and the fee.`,
    )
  }
  if (input.recipientLamports === 0 && input.amountLamports < RENT_EXEMPT_MINIMUM_LAMPORTS) {
    stops.push(
      `This address has never been used. The first send to it must be at least ${formatAmount(RENT_EXEMPT_MINIMUM_LAMPORTS / LAMPORTS_PER_SOL)} SOL, or the network rejects it.`,
    )
  }
  const toSelf = input.recipient.address === input.senderAddress
  const likeKnown = toSelf ? null : findLookalike(input.recipient.address, known)
  const likeOwn =
    toSelf || likeKnown ? null : findLookalike(input.recipient.address, [{ address: input.senderAddress }])
  const lookalike = likeKnown ?? likeOwn
  if (likeKnown) {
    stops.push(
      lookalikeText(
        likeKnown.match,
        likeKnown.name ? `${likeKnown.name}’s address` : 'an address you have sent to before',
      ),
    )
  } else if (likeOwn) {
    stops.push(lookalikeText(likeOwn.match, 'your own address'))
  }

  if (toSelf) checks.push('This is your own address. You would be sending to yourself.')
  const label = input.recipient.requestLabel?.trim()
  if (label && !input.recipient.contactName) {
    const claimed = known.find((entry) => entry.name && entry.name.toLowerCase() === label.toLowerCase())
    checks.push(
      claimed
        ? `The request says it is for ${claimed.name}, but this is not the address you saved for ${claimed.name}.`
        : `The request calls itself “${label}”. That name comes from the request itself; Earshot cannot confirm who it belongs to.`,
    )
  }
  if (!input.knownRecipient && !lookalike) {
    checks.push(
      `You have not sent to this address before. Check it with the person: it ends in ${spokenAddressEnd(input.recipient.address).replace('ending in ', '')}.`,
    )
  }
  if (input.repeatsRecentSend) {
    checks.push(
      'You sent this same amount to this address a moment ago. Check your recent activity before sending again.',
    )
  }
  if (input.balanceLamports !== null && input.balanceLamports > 0) {
    const share = input.amountLamports / input.balanceLamports
    if (share >= 0.5 && share <= 1) checks.push(`This is ${Math.round(share * 100)} percent of your SOL balance.`)
  }
  if (input.solPriceUsd === null) {
    checks.push('The dollar value is missing because the live price could not be loaded.')
  }

  const left =
    input.balanceLamports !== null && stops.length === 0
      ? Math.max(0, input.balanceLamports - input.amountLamports - (input.feeLamports ?? 0)) / LAMPORTS_PER_SOL
      : null

  const lines: PresignLine[] = [
    { label: 'Send', value: `${formatAmount(sol)} SOL${usd !== null ? ` (about ${formatUsd(usd)})` : ''}` },
    { label: 'To', value: `${recipientName}${nameExtra}, ${addressSpoken}` },
    {
      label: 'Network fee',
      value: fee !== null ? `${formatAmount(fee)} SOL${feeUsd !== null ? ` (${spokenUsd(feeUsd)})` : ''}` : 'unknown',
    },
  ]
  if (left !== null) lines.push({ label: 'Left after this', value: `about ${formatAmount(left, 4)} SOL` })
  if (input.solPriceUsd !== null) {
    lines.push({
      label: 'Price used',
      value: `1 SOL = ${formatUsd(input.solPriceUsd)}, CoinGecko${input.priceAt ? `, ${spokenClock(input.priceAt, now)}` : ''}`,
    })
  }
  lines.push({
    label: 'Network',
    value: `${input.cluster}${input.cluster === 'devnet' ? ', test SOL with no real value' : ''}`,
  })

  const spokenParts = [
    `You are about to send ${formatAmount(sol)} SOL${usd !== null ? `, worth about ${spokenUsd(usd)}` : ''},`,
    `to ${recipientName}${nameExtra}, ${addressSpoken}.`,
    fee !== null
      ? `Network fee: ${formatAmount(fee)} SOL${feeUsd !== null ? `, ${spokenUsd(feeUsd)}` : ''}.`
      : 'Network fee unknown.',
  ]
  if (left !== null) spokenParts.push(`After this, about ${formatAmount(left, 4)} SOL is left.`)
  spokenParts.push(`On ${input.cluster}.`)
  if (stops.length) {
    spokenParts.push(`Cannot send. ${stops.join(' ')}`)
    spokenParts.push(
      'You can still choose Practice sign: your wallet signs this transaction and Earshot does not send it.',
    )
  }
  if (checks.length) {
    spokenParts.push(`${checks.length === 1 ? 'One thing to check' : `${checks.length} things to check`}.`)
    spokenParts.push(...checks)
  }
  if (!stops.length) spokenParts.push('To go ahead, choose Confirm and sign. Your wallet will ask you to approve.')

  return {
    lines,
    warnings: [
      ...stops.map((text) => ({ level: 'stop' as const, text })),
      ...checks.map((text) => ({ level: 'check' as const, text })),
    ],
    spoken: spokenParts.join(' '),
    canSend: stops.length === 0,
    recipientName,
  }
}

/** Parses what the user typed or said as an amount of SOL. Returns lamports, or null. */
export function parseSolAmount(text: string): number | null {
  const cleaned = text
    .trim()
    .toLowerCase()
    .replace(/,/g, '')
    .replace(/\s*(sol|solana)$/, '')
  if (!/^\d*\.?\d+$/.test(cleaned)) return null
  const [whole, fraction = ''] = cleaned.split('.')
  if (fraction.length > 9) return null
  const lamports = Number(whole || '0') * LAMPORTS_PER_SOL + Number(fraction.padEnd(9, '0'))
  return Number.isSafeInteger(lamports) ? lamports : null
}

/**
 * An amount of SOL as plain digits: what an amount field shows and `parseSolAmount` reads back.
 * No grouping and no exponent, so a tiny amount from a payment request is not turned into "1e-7".
 */
export function plainSol(sol: number): string {
  if (!Number.isFinite(sol) || sol < 0) return ''
  return sol.toFixed(9).replace(/\.?0+$/, '')
}

/** Parses "$5", "5.50" or "5 dollars" as US dollars. Returns the amount, or null. */
export function parseUsdAmount(text: string): number | null {
  const cleaned = text
    .trim()
    .toLowerCase()
    .replace(/,/g, '')
    .replace(/^\$\s*/, '')
    .replace(/\s*(usd|dollars?|bucks)$/, '')
  if (!/^\d*\.?\d+$/.test(cleaned)) return null
  const value = Number(cleaned)
  return Number.isFinite(value) && value < 1e12 ? value : null
}

/** A dollar amount as lamports at the given SOL price, or null without a usable price. */
export function usdToLamports(usd: number, solPriceUsd: number | null): number | null {
  if (solPriceUsd === null || !(solPriceUsd > 0) || !(usd >= 0)) return null
  const lamports = Math.round((usd / solPriceUsd) * LAMPORTS_PER_SOL)
  return Number.isSafeInteger(lamports) ? lamports : null
}

export interface RecentSend {
  address: string
  lamports: number
  at: number
}

/** Whether this send repeats the last one closely enough to be worth a question. */
export function repeatsRecent(last: RecentSend | null, address: string, lamports: number, now: number): boolean {
  return (
    last !== null &&
    last.address === address &&
    last.lamports === lamports &&
    now - last.at >= 0 &&
    now - last.at < REPEAT_WINDOW_MS
  )
}

/** How a send ended, as far as Earshot could tell. */
export type SendOutcome = 'confirmed' | 'failed' | 'unconfirmed'

export interface Receipt {
  signal: SignalId
  title: string
  lines: PresignLine[]
  spoken: string
}

export interface ReceiptInput {
  outcome: SendOutcome
  amountLamports: number
  recipientName: string
  recipientAddress: string
  feeLamports: number | null
  solPriceUsd: number | null
  cluster: string
  at: number
  now?: number
}

/** The receipt after a send: what happened, to whom, how much, and when. */
export function buildReceipt(input: ReceiptInput): Receipt {
  const now = input.now ?? Date.now()
  const sol = input.amountLamports / LAMPORTS_PER_SOL
  const usd = input.solPriceUsd !== null ? sol * input.solPriceUsd : null
  const amount = `${formatAmount(sol)} SOL`
  const to = `${input.recipientName}, ${spokenAddressEnd(input.recipientAddress)}`
  const lines: PresignLine[] = [
    {
      label: input.outcome === 'confirmed' ? 'Sent' : 'Amount',
      value: `${amount}${usd !== null ? ` (about ${formatUsd(usd)})` : ''}`,
    },
    { label: 'To', value: to },
  ]
  if (input.feeLamports !== null) {
    lines.push({ label: 'Network fee', value: `${formatAmount(input.feeLamports / LAMPORTS_PER_SOL)} SOL` })
  }
  lines.push({ label: 'When', value: spokenClock(input.at, now) }, { label: 'Network', value: input.cluster })

  switch (input.outcome) {
    case 'confirmed':
      return {
        signal: 'good',
        title: 'Confirmed',
        lines,
        spoken: `Confirmed. ${amount} went to ${input.recipientName}.`,
      }
    case 'failed':
      return {
        signal: 'critical',
        title: 'Failed',
        lines,
        spoken: `The network rejected this transaction. ${amount} did not go to ${input.recipientName}. Only the network fee may have been charged.`,
      }
    default:
      return {
        // Not knowing is something to act on, so it gets the sound and vibration of a check.
        signal: 'caution',
        title: 'Not confirmed yet',
        lines,
        spoken:
          'The network has not confirmed it yet. Do not send again now: check your recent activity in a minute first.',
      }
  }
}
