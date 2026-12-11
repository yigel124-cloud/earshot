// What Earshot says before the wallet is asked to sign a send. A sighted user glances at
// a confirm screen; a screen reader user hears it once, in order, so the order matters:
// what, how much in both units, to whom, the fee, then anything that should make them stop.

import { spokenAddressEnd } from '@/lib/address'
import { formatAmount, formatUsd, spokenUsd } from '@/lib/format'

export const LAMPORTS_PER_SOL = 1_000_000_000
/** Below this an empty account cannot be created, so a send to a new address would fail. */
export const RENT_EXEMPT_MINIMUM_LAMPORTS = 890_880

export interface PresignInput {
  recipient: {
    address: string
    /** Name from the user's contacts. */
    contactName?: string
    /** .skr name the address owns. */
    skrName?: string
  }
  amountLamports: number
  /** Live SOL price in USD from CoinGecko; null when it could not be fetched. */
  solPriceUsd: number | null
  feeLamports: number | null
  /** Sender's balance; null when unknown. */
  balanceLamports: number | null
  /** Recipient's current balance; 0 means the account does not exist yet. */
  recipientLamports: number | null
  /** The user has sent to this address before or saved it as a contact. */
  knownRecipient: boolean
  /** The connected account's own address. */
  senderAddress: string
  /** Cluster name as it should be heard: "devnet". */
  cluster: string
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

export function buildPresignSummary(input: PresignInput): PresignSummary {
  const sol = input.amountLamports / LAMPORTS_PER_SOL
  const usd = input.solPriceUsd !== null ? sol * input.solPriceUsd : null
  const fee = input.feeLamports !== null ? input.feeLamports / LAMPORTS_PER_SOL : null
  const feeUsd = fee !== null && input.solPriceUsd !== null ? fee * input.solPriceUsd : null
  const recipientName = input.recipient.contactName ?? input.recipient.skrName ?? 'an address'
  const nameExtra = input.recipient.contactName && input.recipient.skrName ? ` (${input.recipient.skrName})` : ''

  const warnings: PresignWarning[] = []
  if (input.amountLamports <= 0) warnings.push({ level: 'stop', text: 'The amount must be more than zero.' })
  if (input.balanceLamports !== null && input.amountLamports + (input.feeLamports ?? 5000) > input.balanceLamports) {
    warnings.push({
      level: 'stop',
      text: `Not enough SOL. Your balance is ${formatAmount(input.balanceLamports / LAMPORTS_PER_SOL)} SOL, which does not cover this amount and the fee.`,
    })
  }
  if (input.recipient.address === input.senderAddress) {
    warnings.push({ level: 'check', text: 'This is your own address. You would be sending to yourself.' })
  }
  if (input.recipientLamports === 0 && input.amountLamports < RENT_EXEMPT_MINIMUM_LAMPORTS) {
    warnings.push({
      level: 'stop',
      text: `This address has never been used. The first send to it must be at least ${formatAmount(RENT_EXEMPT_MINIMUM_LAMPORTS / LAMPORTS_PER_SOL)} SOL, or the network rejects it.`,
    })
  }
  if (!input.knownRecipient) {
    warnings.push({
      level: 'check',
      text: `You have not sent to this address before. Check it with the person: it ends in ${spokenAddressEnd(input.recipient.address).replace('ending in ', '')}.`,
    })
  }
  if (input.balanceLamports !== null && input.balanceLamports > 0) {
    const share = input.amountLamports / input.balanceLamports
    if (share >= 0.5 && share <= 1) {
      warnings.push({ level: 'check', text: `This is ${Math.round(share * 100)} percent of your SOL balance.` })
    }
  }
  if (input.solPriceUsd === null) {
    warnings.push({ level: 'check', text: 'The dollar value is missing because the live price could not be loaded.' })
  }

  const lines: PresignLine[] = [
    { label: 'Send', value: `${formatAmount(sol)} SOL${usd !== null ? ` (about ${formatUsd(usd)})` : ''}` },
    { label: 'To', value: `${recipientName}${nameExtra}, ${spokenAddressEnd(input.recipient.address)}` },
    {
      label: 'Network fee',
      value: fee !== null ? `${formatAmount(fee)} SOL${feeUsd !== null ? ` (${spokenUsd(feeUsd)})` : ''}` : 'unknown',
    },
    { label: 'Network', value: `${input.cluster}${input.cluster === 'devnet' ? ', test SOL with no real value' : ''}` },
  ]

  const spokenParts = [
    `You are about to send ${formatAmount(sol)} SOL${usd !== null ? `, worth about ${spokenUsd(usd)}` : ''},`,
    `to ${recipientName}${nameExtra}, ${spokenAddressEnd(input.recipient.address)}.`,
    fee !== null
      ? `Network fee: ${formatAmount(fee)} SOL${feeUsd !== null ? `, ${spokenUsd(feeUsd)}` : ''}.`
      : 'Network fee unknown.',
    `On ${input.cluster}.`,
  ]
  const stops = warnings.filter((warning) => warning.level === 'stop')
  const checks = warnings.filter((warning) => warning.level === 'check')
  if (stops.length) {
    spokenParts.push(`Cannot send. ${stops.map((warning) => warning.text).join(' ')}`)
    spokenParts.push(
      'You can still choose Practice sign: your wallet signs this transaction and Earshot does not send it.',
    )
  }
  if (checks.length) {
    spokenParts.push(`${checks.length === 1 ? 'One thing to check' : `${checks.length} things to check`}.`)
    spokenParts.push(...checks.map((warning) => warning.text))
  }
  if (!stops.length) spokenParts.push('To go ahead, choose Confirm and sign. Your wallet will ask you to approve.')

  return {
    lines,
    warnings,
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
