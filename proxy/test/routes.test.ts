import { describe, expect, it } from 'vitest'
import { resolveRoute, RouteError, routes } from '../src/routes'

const SOL_MINT = 'So11111111111111111111111111111111111111112'
const BONK_MINT = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'

function q(params: Record<string, string>) {
  return new URLSearchParams(params)
}

function rejects(name: string, params: Record<string, string>, status = 400) {
  try {
    resolveRoute(name, q(params))
  } catch (error) {
    expect(error).toBeInstanceOf(RouteError)
    expect((error as RouteError).status).toBe(status)
    return
  }
  throw new Error(`${name} accepted ${JSON.stringify(params)}`)
}

describe('resolveRoute', () => {
  it('maps price to /simple/price with fixed options', () => {
    const upstream = resolveRoute('price', q({ ids: 'solana, jupiter-exchange-solana,solana' }))
    expect(upstream.path).toBe('/simple/price')
    expect(upstream.params).toEqual({
      ids: 'solana,jupiter-exchange-solana',
      vs_currencies: 'usd',
      include_24hr_change: 'true',
      include_last_updated_at: 'true',
    })
    expect(upstream.analyst).toBe(false)
  })

  it('puts token addresses in the onchain price path', () => {
    const upstream = resolveRoute('token-price', q({ addresses: `${SOL_MINT},${BONK_MINT}` }))
    expect(upstream.path).toBe(`/onchain/simple/networks/solana/token_price/${SOL_MINT},${BONK_MINT}`)
  })

  it('defaults ohlc to one day and accepts 7 days', () => {
    expect(resolveRoute('ohlc', q({ id: 'solana' })).params.days).toBe('1')
    expect(resolveRoute('ohlc', q({ id: 'solana', days: '7' })).params.days).toBe('7')
  })

  it('checks the aggregate against the timeframe for token ohlcv', () => {
    const upstream = resolveRoute(
      'token-ohlcv',
      q({ address: BONK_MINT, timeframe: 'hour', aggregate: '4', limit: '42' }),
    )
    expect(upstream.path).toBe(`/onchain/networks/solana/tokens/${BONK_MINT}/ohlcv/hour`)
    expect(upstream.params).toEqual({ aggregate: '4', limit: '42', currency: 'usd' })
    expect(upstream.analyst).toBe(true)
    rejects('token-ohlcv', { address: BONK_MINT, timeframe: 'day', aggregate: '4' })
    rejects('token-ohlcv', { address: BONK_MINT, limit: '5000' })
  })

  it('marks the wallet routes as Analyst-only', () => {
    expect(resolveRoute('wallet-balances', q({ address: SOL_MINT })).analyst).toBe(true)
    expect(resolveRoute('wallet-transfers', q({ address: SOL_MINT })).analyst).toBe(true)
  })

  it('lower-cases search queries and allows spaces', () => {
    expect(resolveRoute('search', q({ q: 'Jupiter Exchange' })).params).toEqual({ query: 'jupiter exchange' })
  })

  it('rejects anything that could reach another upstream path', () => {
    rejects('price', { ids: '../coins/list' })
    rejects('ohlc', { id: 'solana/../../key' })
    rejects('ohlc', { id: 'solana', days: '365' })
    rejects('token-info', { address: '0OIl000000000000000000000000000000' })
    rejects('token-info', { address: `${SOL_MINT}/pools` })
    rejects('search', { q: 'bonk?x=1' })
    rejects('price', { ids: Array.from({ length: 51 }, (_, i) => `coin-${i}`).join(',') })
  })

  it('rejects missing parameters and unknown routes', () => {
    rejects('price', {})
    rejects('coin', { id: '' })
    rejects('coins/list', {}, 404)
    rejects('__proto__', {}, 404)
    rejects('toString', {}, 404)
  })

  it('gives every route a cache lifetime', () => {
    const samples: Record<string, Record<string, string>> = {
      price: { ids: 'solana' },
      'token-price': { addresses: SOL_MINT },
      ohlc: { id: 'solana' },
      'token-ohlcv': { address: SOL_MINT },
      'token-info': { address: SOL_MINT },
      token: { address: SOL_MINT },
      'wallet-balances': { address: SOL_MINT },
      'wallet-transfers': { address: SOL_MINT },
      search: { q: 'sol' },
      coin: { id: 'solana' },
    }
    expect(Object.keys(samples).sort()).toEqual(Object.keys(routes).sort())
    for (const [name, params] of Object.entries(samples)) {
      expect(resolveRoute(name, q(params)).ttl).toBeGreaterThan(0)
    }
  })
})
