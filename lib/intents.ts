// A small grammar for spoken questions. No language model: the phrases people use for these
// few jobs are predictable, and a fixed grammar answers instantly, offline, and the same way
// every time. Anything it does not recognise gets a short list of things to try.

import { findAsset, type Asset } from '@/lib/assets'
import { parseSolAmount } from '@/lib/presign'

export type Days = 1 | 7

export type Intent =
  | { kind: 'help' }
  | { kind: 'worth' }
  | { kind: 'history' }
  | { kind: 'airdrop' }
  | { kind: 'receive' }
  | { kind: 'price'; asset?: Asset; query?: string; days: Days }
  | { kind: 'chart'; asset?: Asset; query?: string; days: Days }
  | { kind: 'safety'; asset?: Asset; query?: string }
  | { kind: 'send'; amountLamports: number | null; recipient: string | null }
  | { kind: 'unknown'; text: string }

const NUMBER_WORDS: Record<string, string> = {
  zero: '0',
  oh: '0',
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  ten: '10',
}

/** Lower case, no punctuation except decimal points, number words as digits. */
export function normalize(text: string): string {
  let out = text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9.$ ]+/g, ' ')
    .replace(/\.(?!\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  out = out.replace(/\b(a )?half\b/g, '0.5').replace(/\ba (tenth|10th)\b/g, '0.1')
  out = out.replace(/\b(zero|oh|one|two|three|four|five|six|seven|eight|nine|ten)\b/g, (word) => NUMBER_WORDS[word])
  // "0 point 1" -> "0.1"
  out = out.replace(/\b(\d+) point (\d+)\b/g, '$1.$2').replace(/(^| )point (\d+)\b/g, '$10.$2')
  return out
}

function daysOf(text: string): Days {
  return /\b(week|weekly|7 days|this week|last week|past week)\b/.test(text) ? 7 : 1
}

const FILLER = new Set([
  'the',
  'a',
  'an',
  'my',
  'token',
  'coin',
  'price',
  'of',
  'today',
  'now',
  'right',
  'currently',
  'doing',
  'this',
  'week',
  'chart',
  'for',
  'please',
  'is',
  'it',
])

/** The words left after the grammar's own, as a search query for an unknown token. */
function leftover(text: string): string | undefined {
  const words = text.split(' ').filter((word) => word && !FILLER.has(word))
  const query = words.join(' ').trim()
  return query.length >= 2 && query.length <= 40 ? query : undefined
}

export function parseIntent(raw: string): Intent {
  const text = normalize(raw)
  if (!text) return { kind: 'unknown', text: raw }
  const asset = findAsset(text)

  if (/\b(help|what can (you|i)|commands?|options)\b/.test(text)) return { kind: 'help' }

  const send = /\b(send|pay|transfer)\b(.*)$/.exec(text)
  if (send) {
    const rest = send[2]
    const amount = /(\d*\.?\d+)\s*(sol|solana|soul|sole)?\b/.exec(rest)
    const to = /\bto (.+)$/.exec(rest)
    const recipient = to ? to[1].replace(/\b(please|now)\b/g, '').trim() : null
    return {
      kind: 'send',
      amountLamports: amount ? parseSolAmount(amount[1]) : null,
      recipient: recipient || null,
    }
  }

  if (/\b(airdrop|faucet|test sol|devnet sol|free sol|get sol)\b/.test(text)) return { kind: 'airdrop' }

  if (/\b(receive|get paid|my (address|qr|qr code|code)|deposit)\b/.test(text)) return { kind: 'receive' }

  if (
    /\b(transactions?|history|activity|recent (sends?|payments?|transfers?)|last (\d+ )?(sends?|payments?|transfers?))\b/.test(
      text,
    )
  ) {
    return { kind: 'history' }
  }

  const safety = /\b(safe|safety|risky|risk|scam|rug|rugpull|legit|trustworthy|trust)\b/.test(text)
  if (safety) {
    if (asset) return { kind: 'safety', asset }
    const match = /\b(?:is|are)\s+(.+?)\s+(?:safe|legit|a scam|risky|trustworthy)\b/.exec(text)
    return {
      kind: 'safety',
      query: match
        ? leftover(match[1])
        : leftover(text.replace(/\b(safe|safety|risky|risk|scam|rug|legit|trust\w*)\b/g, '')),
    }
  }

  if (/\b(chart|graph|hear|listen|play|sound)\b/.test(text)) {
    const query = asset ? undefined : leftover(text.replace(/\b(chart|graph|hear|listen|play|sound|to|me|let)\b/g, ''))
    return { kind: 'chart', asset, query, days: daysOf(text) }
  }

  if (
    /\b(worth|balance|portfolio|holdings|net worth|how much (money )?(do i|have i|i have)|my (wallet|account))\b/.test(
      text,
    )
  ) {
    return { kind: 'worth' }
  }

  if (asset) return { kind: 'price', asset, days: daysOf(text) }

  const priceMatch =
    /\b(?:price of|price for|how much is|how is|hows|whats|what is|value of)\s+(.+)$/.exec(text) ??
    /^(.+?)\s+price\b/.exec(text)
  if (priceMatch) {
    const query = leftover(priceMatch[1])
    if (query) return { kind: 'price', query, days: daysOf(text) }
  }

  return { kind: 'unknown', text: raw }
}

export const HELP_TEXT =
  'You can ask: What is my wallet worth? How is SOL doing today? Play the SOL chart for this week. Is BONK safe? Read my recent transactions. Send 0.1 SOL to Dana. Show my address. Get test SOL.'

/** Questions offered as one-tap examples on the Ask screen. Each is checked against the grammar in the tests. */
export const EXAMPLES = [
  'What is my wallet worth?',
  'How is SOL doing today?',
  'Play the SOL chart for this week',
  'Is BONK safe?',
  'Show my address',
]

/** Words that help speech recognition with token names. */
export const CONTEXT_STRINGS = ['Solana', 'SOL', 'Seeker', 'SKR', 'BONK', 'Jupiter', 'USDC', 'airdrop', 'devnet']
