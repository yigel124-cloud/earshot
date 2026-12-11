// The app's only way to CoinGecko: Earshot's proxy Worker (see proxy/). The proxy holds the
// API key; nothing here does.

import { AppConfig } from '@/constants/app-config'
import { candlesFromCoinOhlc, candlesFromOnchainOhlcv, type Candle } from '@/lib/chart'

export class DataError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message)
  }
}

async function get<T>(route: string, params: Record<string, string>): Promise<T> {
  const query = Object.entries(params)
    .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
    .join('&')
  const url = `${AppConfig.proxyUrl}/v1/${route}${query ? `?${query}` : ''}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15_000)
  let response: Response
  try {
    response = await fetch(url, { headers: { accept: 'application/json' }, signal: controller.signal })
  } catch {
    throw new DataError('Could not reach the price service. Check the internet connection.', 0, 'offline')
  } finally {
    clearTimeout(timer)
  }
  const body = (await response.json().catch(() => null)) as (T & { error?: string; message?: string }) | null
  if (!response.ok || body === null) {
    const code = body?.error ?? 'error'
    const message =
      code === 'rate_limited'
        ? 'Too many requests. Try again in a minute.'
        : code === 'needs_key'
          ? 'This data is not available right now.'
          : response.status === 404
            ? 'CoinGecko has no data for that.'
            : 'The price service had a problem. Try again shortly.'
    throw new DataError(message, response.status, code)
  }
  return body
}

export interface CoinPrice {
  usd: number
  change24h: number | null
  updatedAt: number | null
}

/** Live prices of listed coins, by CoinGecko id. */
export async function getPrices(ids: string[]): Promise<Record<string, CoinPrice>> {
  const body = await get<Record<string, { usd?: number; usd_24h_change?: number; last_updated_at?: number }>>('price', {
    ids: ids.join(','),
  })
  const prices: Record<string, CoinPrice> = {}
  for (const [id, value] of Object.entries(body)) {
    if (typeof value?.usd === 'number') {
      prices[id] = {
        usd: value.usd,
        change24h: typeof value.usd_24h_change === 'number' ? value.usd_24h_change : null,
        updatedAt: typeof value.last_updated_at === 'number' ? value.last_updated_at * 1000 : null,
      }
    }
  }
  return prices
}

/** OHLC candles of a listed coin: 30-minute candles for 1 day, 4-hour candles for 7 days. */
export async function getCoinCandles(id: string, days: 1 | 7): Promise<Candle[]> {
  return candlesFromCoinOhlc(await get<unknown>('ohlc', { id, days: String(days) }))
}

/** OHLCV candles of any Solana token, from its most liquid pool. */
export async function getTokenCandles(mint: string, days: 1 | 7): Promise<Candle[]> {
  const params =
    days === 1
      ? { address: mint, timeframe: 'minute', aggregate: '15', limit: '96' }
      : { address: mint, timeframe: 'hour', aggregate: '4', limit: '42' }
  return candlesFromOnchainOhlcv(await get<unknown>('token-ohlcv', params))
}

/** Token metadata and safety signals (GeckoTerminal). */
export function getTokenInfo(mint: string): Promise<unknown> {
  return get<unknown>('token-info', { address: mint })
}

/** Token market data, with liquidity across its pools (GeckoTerminal). */
export function getToken(mint: string): Promise<unknown> {
  return get<unknown>('token', { address: mint })
}

export interface Holding {
  mint: string
  symbol: string
  name: string
  amount: number
  priceUsd: number | null
  valueUsd: number | null
  change24h: number | null
  coingeckoId: string | null
}

export interface WalletValue {
  totalUsd: number
  /** How many tokens the wallet holds; `holdings` lists only the 50 most valuable. */
  tokenCount: number
  holdings: Holding[]
}

/** Every token a mainnet wallet holds, valued by CoinGecko (Analyst plan). */
export async function getWalletBalances(address: string): Promise<WalletValue> {
  const body = await get<{
    data?: {
      attributes?: { total_value_usd?: string; total_holdings?: number | string; balances?: Record<string, unknown>[] }
    }
  }>('wallet-balances', { address })
  const attributes = body.data?.attributes
  const holdings: Holding[] = (attributes?.balances ?? []).map((row) => {
    const decimals = Number(row.decimals ?? 0)
    const balance = row.balance !== null && row.balance !== undefined ? Number(row.balance) : NaN
    const amount = Number.isFinite(balance) ? balance : Number(row.balance_raw ?? 0) / 10 ** decimals
    const price = row.price_usd !== null && row.price_usd !== undefined ? Number(row.price_usd) : null
    const value = row.value_usd !== null && row.value_usd !== undefined ? Number(row.value_usd) : null
    const change = row.h24_price_change_percentage
    return {
      mint: String(row.address ?? ''),
      symbol: String(row.symbol ?? '?'),
      name: String(row.name ?? row.symbol ?? 'Unknown token'),
      amount,
      priceUsd: Number.isFinite(price) ? price : null,
      valueUsd: Number.isFinite(value) ? value : null,
      change24h: change !== null && change !== undefined && Number.isFinite(Number(change)) ? Number(change) : null,
      coingeckoId: typeof row.coingecko_coin_id === 'string' ? row.coingecko_coin_id : null,
    }
  })
  const total = Number(attributes?.total_value_usd ?? NaN)
  const count = Number(attributes?.total_holdings ?? NaN)
  return {
    totalUsd: Number.isFinite(total) ? total : holdings.reduce((sum, h) => sum + (h.valueUsd ?? 0), 0),
    tokenCount: Number.isFinite(count) && count >= holdings.length ? count : holdings.length,
    holdings,
  }
}

export interface SearchHit {
  id: string
  name: string
  symbol: string
  rank: number | null
}

/** Coins whose name or symbol matches a spoken word, biggest first. */
export async function searchCoins(query: string): Promise<SearchHit[]> {
  const body = await get<{ coins?: { id: string; name: string; symbol: string; market_cap_rank?: number | null }[] }>(
    'search',
    { q: query },
  )
  return (body.coins ?? []).slice(0, 5).map((coin) => ({
    id: coin.id,
    name: coin.name,
    symbol: coin.symbol.toUpperCase(),
    rank: coin.market_cap_rank ?? null,
  }))
}

/** A listed coin's Solana mint, when it has one. */
export async function getSolanaMint(id: string): Promise<string | null> {
  const body = await get<{ platforms?: Record<string, string | null> }>('coin', { id })
  const mint = body.platforms?.solana
  return typeof mint === 'string' && mint.length > 0 ? mint : null
}
