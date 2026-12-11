// Solana addresses for people who listen to them. Base58 is case-sensitive, so when an
// address is spelled out, capitals are said as "capital K" and digits as digits. Nobody
// should have to hear all 44 characters: the first four and last four are what people
// compare when they check an address with someone.

import { isAddress } from '@solana/kit'

export function isSolanaAddress(text: string): boolean {
  return isAddress(text.trim())
}

/** "7xKp…3Q2k" for display. */
export function shortAddress(address: string): string {
  return address.length <= 10 ? address : `${address.slice(0, 4)}…${address.slice(-4)}`
}

/** One character as it should be spoken: "capital K", "x", "7". */
export function spokenChar(char: string): string {
  if (/[A-Z]/.test(char)) return `capital ${char}`
  return char
}

/** Characters spelled out for a screen reader: "3, capital Q, 2, k". */
export function spell(text: string): string {
  return [...text].map(spokenChar).join(', ')
}

/** "ending in 3, capital Q, 2, k". */
export function spokenAddressEnd(address: string): string {
  return `ending in ${spell(address.slice(-4))}`
}

/** "starting with 7, x, capital K, p and ending in 3, capital Q, 2, k". */
export function spokenAddress(address: string): string {
  return `starting with ${spell(address.slice(0, 4))} and ${spokenAddressEnd(address)}`
}

export interface PaymentRequest {
  recipient: string
  /** Amount in the transferred token's units, when the request sets one. */
  amount?: number
  /** Mint of an SPL token transfer; absent for SOL. */
  splToken?: string
  label?: string
  message?: string
}

/**
 * Reads what a QR code or a paste holds: a bare address, or a Solana Pay transfer request
 * (`solana:<recipient>?amount=1.5&spl-token=<mint>&label=...&message=...`).
 */
export function parsePaymentRequest(text: string): PaymentRequest | null {
  const trimmed = text.trim()
  if (isSolanaAddress(trimmed)) return { recipient: trimmed }
  const match = /^solana:([1-9A-HJ-NP-Za-km-z]{32,44})(?:\?(.*))?$/.exec(trimmed)
  if (!match || !isSolanaAddress(match[1])) return null
  const request: PaymentRequest = { recipient: match[1] }
  const params = parseQuery(match[2] ?? '')
  if (!params) return null
  const amount = params.get('amount') ?? null
  if (amount !== null) {
    if (!/^\d+(\.\d+)?$/.test(amount)) return null
    request.amount = Number(amount)
  }
  const splToken = params.get('spl-token') ?? null
  if (splToken !== null) {
    if (!isSolanaAddress(splToken)) return null
    request.splToken = splToken
  }
  const label = params.get('label')
  if (label) request.label = label.slice(0, 80)
  const message = params.get('message')
  if (message) request.message = message.slice(0, 160)
  return request
}

/** A query string as a map, without relying on the runtime's URLSearchParams. */
function parseQuery(query: string): Map<string, string> | null {
  const params = new Map<string, string>()
  for (const pair of query.split('&')) {
    if (!pair) continue
    const [rawKey, ...rest] = pair.split('=')
    try {
      const key = decodeURIComponent(rawKey.replace(/\+/g, ' '))
      if (!params.has(key)) params.set(key, decodeURIComponent(rest.join('=').replace(/\+/g, ' ')))
    } catch {
      return null
    }
  }
  return params
}
