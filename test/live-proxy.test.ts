// Live checks against a running proxy that has the CoinGecko key: the token list in lib/assets.ts
// and every response shape Earshot parses. Skipped unless LIVE_PROXY is set:
//   cd proxy && npm run dev        (COINGECKO_API_KEY in proxy/.dev.vars)
//   LIVE_PROXY=1 npx vitest run test/live-proxy.test.ts
// Set EXPO_PUBLIC_EARSHOT_PROXY_URL to check a deployed proxy instead.
import { describe, expect, it } from 'vitest'

import { AppConfig } from '@/constants/app-config'
import { ASSETS, SOL } from '@/lib/assets'
import { summarize } from '@/lib/chart'
import {
  getCoinCandles,
  getPrices,
  getSolanaMint,
  getToken,
  getTokenCandles,
  getTokenInfo,
  getWalletBalances,
  searchCoins,
} from '@/lib/coingecko'
import { assessSafety, safetyFacts } from '@/lib/safety'

const SKR = ASSETS.find((asset) => asset.symbol === 'SKR')!
const BONK = ASSETS.find((asset) => asset.symbol === 'BONK')!
// A public exchange hot wallet with many holdings; read only.
const WATCHED = process.env.LIVE_WALLET ?? '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM'

describe.skipIf(!process.env.LIVE_PROXY)('live proxy', { timeout: 60_000 }, () => {
  it('uses the CoinGecko key', async () => {
    const health = (await (await fetch(`${AppConfig.proxyUrl}/health`)).json()) as { upstream?: string }
    expect(health.upstream).toBe('coingecko-pro')
  })

  it('matches every token in lib/assets.ts to its CoinGecko mint, decimals and symbol', async () => {
    const problems: string[] = []
    for (const asset of ASSETS.filter((a) => a !== SOL)) {
      const coin = (await (await fetch(`${AppConfig.proxyUrl}/v1/coin?id=${asset.id}`)).json()) as {
        symbol?: string
        detail_platforms?: { solana?: { contract_address?: string; decimal_place?: number } }
      }
      const solana = coin.detail_platforms?.solana
      if (solana?.contract_address !== asset.mint) problems.push(`${asset.id}: mint ${solana?.contract_address}`)
      if (solana?.decimal_place !== asset.decimals) problems.push(`${asset.id}: decimals ${solana?.decimal_place}`)
      if (coin.symbol?.toUpperCase() !== asset.symbol) problems.push(`${asset.id}: symbol ${coin.symbol}`)
    }
    expect(problems).toEqual([])
  })

  it('prices coins and charts them', async () => {
    const prices = await getPrices(['solana', SKR.id])
    expect(prices.solana.usd).toBeGreaterThan(0)
    expect(prices[SKR.id].usd).toBeGreaterThan(0)
    const day = await getCoinCandles(SKR.id, 1)
    expect(day.length).toBeGreaterThanOrEqual(40)
    expect(summarize(day)).not.toBeNull()
  })

  it('charts a token from its pools, oldest candle first', async () => {
    for (const days of [1, 7] as const) {
      const candles = await getTokenCandles(SKR.mint, days)
      expect(candles.length).toBeGreaterThanOrEqual(days === 1 ? 80 : 35)
      expect(candles.every((candle, i) => i === 0 || candle.t > candles[i - 1].t)).toBe(true)
    }
  })

  it('reads safety signals and liquidity', async () => {
    const [info, token] = await Promise.all([getTokenInfo(BONK.mint), getToken(BONK.mint)])
    const facts = safetyFacts(info, token)
    expect(facts.symbol.toUpperCase()).toBe('BONK')
    expect(facts.mintAuthority).not.toBeNull()
    expect(facts.freezeAuthority).not.toBeNull()
    expect(facts.top10Pct).toBeGreaterThan(0)
    expect(facts.liquidityUsd).toBeGreaterThan(0)
    expect(assessSafety(facts).spoken).toMatch(/not advice/)
  })

  it('values a watched wallet', async () => {
    const value = await getWalletBalances(WATCHED)
    expect(value.holdings.length).toBeGreaterThan(0)
    expect(value.tokenCount).toBeGreaterThanOrEqual(value.holdings.length)
    expect(value.totalUsd).toBeGreaterThan(0)
    const [top] = value.holdings
    expect(top.symbol).not.toBe('?')
    expect(top.amount).toBeGreaterThan(0)
    expect(top.valueUsd).not.toBeNull()
  })

  it('turns a spoken name into a coin and its mint', async () => {
    const [hit] = await searchCoins('popcat')
    expect(hit.id).toBe('popcat')
    expect(await getSolanaMint(hit.id)).toMatch(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/)
  })
})
