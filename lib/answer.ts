// Turns a parsed question into a spoken answer. Data access is passed in, so the wording can
// be tested without a phone, a wallet or the network.

import { assetById, SOL, type Asset } from '@/lib/assets'
import { describeChart, summarize, type Candle } from '@/lib/chart'
import type { CoinPrice, WalletValue } from '@/lib/coingecko'
import { formatAmount, plural, spokenChange, spokenUnitPrice, spokenUsd, spokenWhen } from '@/lib/format'
import { HELP_TEXT, type Intent } from '@/lib/intents'
import { LAMPORTS_PER_SOL } from '@/lib/presign'
import { assessSafety, safetyFacts } from '@/lib/safety'
import type { SignalId } from '@/lib/signals'
import type { Activity } from '@/lib/solana'
import { spokenAddressEnd } from '@/lib/address'

export interface AnswerContext {
  /** Connected wallet address, or null. */
  account: string | null
  cluster: string
  getBalanceLamports: () => Promise<number>
  getPrices: (ids: string[]) => Promise<Record<string, CoinPrice>>
  getCoinCandles: (id: string, days: 1 | 7) => Promise<Candle[]>
  getTokenInfo: (mint: string) => Promise<unknown>
  getToken: (mint: string) => Promise<unknown>
  searchCoins: (query: string) => Promise<{ id: string; name: string; symbol: string }[]>
  getSolanaMint: (id: string) => Promise<string | null>
  getActivity: () => Promise<Activity[]>
  /** Holdings of the optional watch-only mainnet address, or null when none is set. */
  getWatchValue: (() => Promise<WalletValue>) | null
  /** Contact name or .skr name for an address, when known. */
  nameOf: (address: string) => string | undefined
  now?: number
}

export type AnswerAction =
  | { type: 'chart'; id: string; symbol: string; mint?: string; days: 1 | 7 }
  | { type: 'send'; amountLamports: number | null; recipient: string | null }
  | { type: 'airdrop' }
  | { type: 'receive' }

export interface Answer {
  text: string
  action?: AnswerAction
}

const NOT_CONNECTED = 'No wallet is connected yet. Go back to the home screen and choose Connect wallet.'

interface Resolved {
  id: string
  symbol: string
  name: string
  mint?: string
}

async function resolveToken(asset: Asset | undefined, query: string | undefined, ctx: AnswerContext) {
  if (asset) return { id: asset.id, symbol: asset.symbol, name: asset.name, mint: asset.mint } satisfies Resolved
  if (!query) return null
  const [hit] = await ctx.searchCoins(query)
  if (!hit) return null
  const known = assetById(hit.id)
  return { id: hit.id, symbol: hit.symbol, name: hit.name, mint: known?.mint } satisfies Resolved
}

export async function answer(intent: Intent, ctx: AnswerContext): Promise<Answer> {
  const now = ctx.now ?? Date.now()
  switch (intent.kind) {
    case 'help':
      return { text: HELP_TEXT }

    case 'unknown':
      return { text: `Sorry, I did not catch a question I can answer. ${HELP_TEXT}` }

    case 'airdrop':
      if (!ctx.account) return { text: NOT_CONNECTED }
      return { text: `Asking the ${ctx.cluster} faucet for 1 test SOL.`, action: { type: 'airdrop' } }

    case 'receive':
      if (!ctx.account) return { text: NOT_CONNECTED }
      return {
        text: 'Opening Receive: your address to scan, copy or share. Earshot tells you when money arrives.',
        action: { type: 'receive' },
      }

    case 'send':
      if (!ctx.account) return { text: NOT_CONNECTED }
      return {
        text: 'Opening Send. Earshot will read everything back before your wallet signs.',
        action: { type: 'send', amountLamports: intent.amountLamports, recipient: intent.recipient },
      }

    case 'worth': {
      const parts: string[] = []
      if (ctx.account) {
        const [lamports, prices] = await Promise.all([ctx.getBalanceLamports(), ctx.getPrices([SOL.id])])
        const sol = lamports / LAMPORTS_PER_SOL
        const price = prices[SOL.id]?.usd
        parts.push(
          `Your ${ctx.cluster} wallet holds ${formatAmount(sol)} SOL` +
            (price !== undefined ? `, worth about ${spokenUsd(sol * price)} at today's SOL price` : '') +
            `. ${ctx.cluster === 'devnet' ? 'Devnet SOL is for testing and has no real value.' : ''}`.trimEnd(),
        )
      } else {
        parts.push('No wallet is connected.')
      }
      if (ctx.getWatchValue) {
        const value = await ctx.getWatchValue()
        const top = value.holdings.filter((h) => (h.valueUsd ?? 0) > 0).slice(0, 3)
        parts.push(
          `Your watched mainnet wallet is worth about ${spokenUsd(value.totalUsd)}, across ${plural(value.tokenCount, 'token')}.`,
        )
        if (top.length) {
          parts.push(`Largest: ${top.map((h) => `${h.symbol}, ${spokenUsd(h.valueUsd ?? 0)}`).join('; ')}.`)
        }
      }
      return { text: parts.join(' ') }
    }

    case 'price': {
      const token = await resolveToken(intent.asset, intent.query, ctx)
      if (!token) return { text: `I could not find a token called ${intent.query ?? 'that'} on CoinGecko.` }
      if (intent.days === 7) {
        const candles = await ctx.getCoinCandles(token.id, 7)
        const summary = summarize(candles)
        if (!summary) return { text: `CoinGecko has no chart for ${token.symbol} this week.` }
        return {
          text: `${token.name}, ${token.symbol}, is ${spokenUnitPrice(summary.close, token.symbol)}, ${spokenChange(summary.changePct)} over the last 7 days.`,
        }
      }
      const prices = await ctx.getPrices([token.id])
      const price = prices[token.id]
      if (!price) return { text: `CoinGecko has no live price for ${token.symbol}.` }
      const change = price.change24h !== null ? `, ${spokenChange(price.change24h)} in the last 24 hours` : ''
      return { text: `${token.name}, ${token.symbol}, is ${spokenUnitPrice(price.usd, token.symbol)}${change}.` }
    }

    case 'chart': {
      const token = await resolveToken(intent.asset ?? (intent.query ? undefined : SOL), intent.query, ctx)
      if (!token) return { text: `I could not find a token called ${intent.query ?? 'that'} on CoinGecko.` }
      return {
        text: `Playing the ${token.symbol} chart for the last ${intent.days === 7 ? '7 days' : '24 hours'}.`,
        action: { type: 'chart', id: token.id, symbol: token.symbol, mint: token.mint, days: intent.days },
      }
    }

    case 'safety': {
      const token = await resolveToken(intent.asset, intent.query, ctx)
      if (!token) return { text: `I could not find a token called ${intent.query ?? 'that'} on CoinGecko.` }
      const mint = token.mint ?? (await ctx.getSolanaMint(token.id))
      if (!mint) return { text: `${token.name} is not a Solana token, so I have no onchain safety data for it.` }
      const [info, data] = await Promise.all([ctx.getTokenInfo(mint), ctx.getToken(mint).catch(() => null)])
      return { text: assessSafety(safetyFacts(info, data)).spoken }
    }

    case 'history': {
      if (!ctx.account) return { text: NOT_CONNECTED }
      const activity = await ctx.getActivity()
      if (!activity.length) return { text: `This ${ctx.cluster} wallet has no transactions yet.` }
      const lines = describeActivity(activity, ctx.nameOf, now).map((line) => line.text)
      return { text: `Your last ${plural(activity.length, 'transaction')}, newest first. ${lines.join(' ')}` }
    }
  }
}

export interface ActivityLine {
  signature: string
  /** Received, sent, failed (critical) or no change (flat). */
  signal: SignalId
  /** One word for the screen: "Received", "Sent", "Failed", "No change". */
  title: string
  /** The rest, for the screen: "0.5 SOL from Dana at 8 PM". */
  detail: string
  /** The whole sentence, for speech. */
  text: string
}

/** Recent transactions as sentences, each with the signal that marks it on screen. */
export function describeActivity(
  activity: Activity[],
  nameOf: (address: string) => string | undefined,
  now: number = Date.now(),
): ActivityLine[] {
  return activity.map((item) => {
    const when = item.time ? spokenWhen(item.time, now) : 'at an unknown time'
    const amount = formatAmount(Math.abs(item.changeLamports) / LAMPORTS_PER_SOL)
    const other = item.counterparty
      ? (nameOf(item.counterparty) ?? `an address ${spokenAddressEnd(item.counterparty)}`)
      : null
    const line = (signal: SignalId, title: string, detail: string, text: string) => ({
      signature: item.signature,
      signal,
      title,
      detail,
      text,
    })
    if (item.failed) return line('critical', 'Failed', `A transaction ${when}`, `A transaction ${when} failed.`)
    if (item.changeLamports > 0) {
      const detail = `${amount} SOL${other ? ` from ${other}` : ''} ${when}`
      return line('received', 'Received', detail, `Received ${detail}.`)
    }
    if (item.changeLamports < 0 && other) {
      const detail = `${amount} SOL to ${other} ${when}, including the fee`
      return line('sent', 'Sent', detail, `Sent ${detail}.`)
    }
    return line(
      item.changeLamports < 0 ? 'sent' : 'flat',
      item.changeLamports < 0 ? 'Paid out' : 'No change',
      `${amount} SOL ${when}`,
      `A transaction ${when} changed your balance by ${amount} SOL.`,
    )
  })
}

/** The chart description used after playing a chart, kept here with the other wording. */
export function chartAnswer(candles: Candle[], symbol: string, days: 1 | 7, now = Date.now()): string {
  const summary = summarize(candles)
  if (!summary) return `CoinGecko returned no chart data for ${symbol}.`
  return describeChart(summary, { symbol, rangeLabel: days === 7 ? 'the last 7 days' : 'the last 24 hours', now })
}
