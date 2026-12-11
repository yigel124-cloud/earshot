// The only CoinGecko requests this proxy will make. Every route has a fixed upstream path,
// validated parameters and a cache lifetime, so the proxy cannot be turned into an open
// relay for the API key.

export class RouteError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message)
  }
}

export interface Upstream {
  /** Path under the CoinGecko API base, starting with a slash. */
  path: string
  /** Query parameters sent upstream. */
  params: Record<string, string>
  /** Seconds a response may be served from cache. */
  ttl: number
  /** True when the endpoint is only open to the Analyst plan and above. */
  analyst: boolean
}

type Builder = (query: URLSearchParams) => Upstream

const COIN_ID = /^[a-z0-9][a-z0-9-]{0,79}$/
// Solana addresses are base58: no 0, O, I or l.
const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const SEARCH = /^[\p{L}\p{N} .$_-]{1,40}$/u

function one(query: URLSearchParams, name: string): string {
  const value = query.get(name)
  if (value === null || value.trim() === '') throw new RouteError(`Missing parameter: ${name}`)
  return value.trim()
}

function list(query: URLSearchParams, name: string, pattern: RegExp, max: number): string[] {
  const items = one(query, name)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  if (items.length === 0) throw new RouteError(`Missing parameter: ${name}`)
  if (items.length > max) throw new RouteError(`Too many values in ${name} (max ${max})`)
  for (const item of items) {
    if (!pattern.test(item)) throw new RouteError(`Invalid value in ${name}`)
  }
  return [...new Set(items)]
}

function coinId(query: URLSearchParams, name = 'id'): string {
  const id = one(query, name)
  if (!COIN_ID.test(id)) throw new RouteError(`Invalid ${name}`)
  return id
}

function mint(query: URLSearchParams, name = 'address'): string {
  const address = one(query, name)
  if (!MINT.test(address)) throw new RouteError(`Invalid ${name}`)
  return address
}

function choice<T extends string>(query: URLSearchParams, name: string, allowed: readonly T[], fallback: T): T {
  const value = query.get(name) ?? fallback
  if (!(allowed as readonly string[]).includes(value)) throw new RouteError(`Invalid ${name}`)
  return value as T
}

function int(query: URLSearchParams, name: string, min: number, max: number, fallback: number): number {
  const raw = query.get(name)
  if (raw === null) return fallback
  if (!/^\d{1,4}$/.test(raw)) throw new RouteError(`Invalid ${name}`)
  const value = Number(raw)
  if (value < min || value > max) throw new RouteError(`${name} must be between ${min} and ${max}`)
  return value
}

const AGGREGATES = { minute: ['1', '5', '15'], hour: ['1', '4', '12'], day: ['1'] } as const

export const routes: Record<string, Builder> = {
  // Prices of coins listed on CoinGecko, by coin id.
  price: (q) => ({
    path: '/simple/price',
    params: {
      ids: list(q, 'ids', COIN_ID, 50).join(','),
      vs_currencies: 'usd',
      include_24hr_change: 'true',
      include_last_updated_at: 'true',
    },
    ttl: 30,
    analyst: false,
  }),

  // Onchain prices of Solana tokens, by mint address.
  'token-price': (q) => ({
    path: `/onchain/simple/networks/solana/token_price/${list(q, 'addresses', MINT, 30).join(',')}`,
    params: { include_24hr_price_change: 'true', include_total_reserve_in_usd: 'true' },
    ttl: 30,
    analyst: false,
  }),

  // OHLC candles of a listed coin: 30-minute candles for 1 day, 4-hour candles for 7 days.
  ohlc: (q) => ({
    path: `/coins/${coinId(q)}/ohlc`,
    params: { vs_currency: 'usd', days: choice(q, 'days', ['1', '7', '30'] as const, '1') },
    ttl: 300,
    analyst: false,
  }),

  // OHLCV candles of any Solana token, from its most liquid pool.
  'token-ohlcv': (q) => {
    const timeframe = choice(q, 'timeframe', ['minute', 'hour', 'day'] as const, 'hour')
    const aggregate = choice(q, 'aggregate', AGGREGATES[timeframe], AGGREGATES[timeframe][0])
    return {
      path: `/onchain/networks/solana/tokens/${mint(q)}/ohlcv/${timeframe}`,
      params: { aggregate, limit: String(int(q, 'limit', 1, 200, 48)), currency: 'usd' },
      ttl: 120,
      analyst: true,
    }
  },

  // Token metadata and safety signals: GT score, mint and freeze authority, holders.
  'token-info': (q) => ({
    path: `/onchain/networks/solana/tokens/${mint(q)}/info`,
    params: {},
    ttl: 3600,
    analyst: false,
  }),

  // Token market data with its most liquid pools (liquidity, volume).
  token: (q) => ({
    path: `/onchain/networks/solana/tokens/${mint(q)}`,
    params: { include: 'top_pools' },
    ttl: 120,
    analyst: false,
  }),

  // Every token a Solana wallet holds, with USD value and liquidity per holding.
  'wallet-balances': (q) => ({
    path: `/onchain/wallets/${mint(q)}/balances`,
    params: { networks: 'solana', sort: 'value_usd_desc', per_page: '50' },
    ttl: 60,
    analyst: true,
  }),

  // Recent SPL token transfers of a Solana wallet.
  'wallet-transfers': (q) => ({
    path: `/onchain/networks/solana/wallets/${mint(q)}/transfers`,
    params: { per_page: String(int(q, 'limit', 1, 25, 10)) },
    ttl: 60,
    analyst: true,
  }),

  // Turns a spoken name ("bonk", "jupiter") into coin ids.
  search: (q) => {
    const query = one(q, 'q')
    if (!SEARCH.test(query)) throw new RouteError('Invalid q')
    return { path: '/search', params: { query: query.toLowerCase() }, ttl: 3600, analyst: false }
  },

  // A listed coin's details, including its Solana mint address.
  coin: (q) => ({
    path: `/coins/${coinId(q)}`,
    params: {
      localization: 'false',
      tickers: 'false',
      market_data: 'true',
      community_data: 'false',
      developer_data: 'false',
      sparkline: 'false',
    },
    ttl: 3600,
    analyst: false,
  }),
}

export function resolveRoute(name: string, query: URLSearchParams): Upstream {
  const build = Object.prototype.hasOwnProperty.call(routes, name) ? routes[name] : undefined
  if (!build) throw new RouteError('Unknown route', 404)
  return build(query)
}
