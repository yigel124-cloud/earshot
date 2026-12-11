import { describe, expect, it, vi } from 'vitest'
import { answer, chartAnswer, describeActivity, type AnswerContext } from '@/lib/answer'
import { assetById } from '@/lib/assets'
import type { Candle } from '@/lib/chart'
import { parseIntent } from '@/lib/intents'

const ME = '8uVuUez2AiRnDa44LxF2H6a8G2fTwfrCKYx7L5xp9W5u'
const DANA = '8tGaEo4DvWhmtWzDEgbWX673tgR6M3hW7xa2qHxG5R2z'
const now = new Date(2026, 11, 10, 21, 0).getTime()

function ctx(overrides: Partial<AnswerContext> = {}): AnswerContext {
  return {
    account: ME,
    cluster: 'devnet',
    getBalanceLamports: async () => 2_500_000_000,
    getPrices: async (ids) =>
      Object.fromEntries(
        ids.map((id) => [id, { usd: id === 'bonk' ? 0.0000186 : 57.75, change24h: -5.1, updatedAt: now }]),
      ),
    getCoinCandles: async () => [],
    getTokenInfo: async () => ({
      data: {
        attributes: { name: 'Bonk', symbol: 'BONK', mint_authority: 'no', freeze_authority: 'no', gt_score: 88 },
      },
    }),
    getToken: async () => ({ data: { attributes: { total_reserve_in_usd: '12000000' } } }),
    searchCoins: async () => [],
    getSolanaMint: async () => null,
    getActivity: async () => [],
    getWatchValue: null,
    nameOf: (address) => (address === DANA ? 'Dana' : undefined),
    now,
    ...overrides,
  }
}

describe('answer', () => {
  it('values the devnet wallet at the live SOL price and says it is test money', async () => {
    const result = await answer(parseIntent('What is my wallet worth?'), ctx())
    expect(result.text).toBe(
      "Your devnet wallet holds 2.5 SOL, worth about $144.38 at today's SOL price. Devnet SOL is for testing and has no real value.",
    )
  })

  it('adds the watched mainnet wallet when there is one', async () => {
    const result = await answer(
      parseIntent('how much do I have'),
      ctx({
        getWatchValue: async () => ({
          totalUsd: 1234.5,
          tokenCount: 2,
          holdings: [
            {
              mint: 'a',
              symbol: 'SOL',
              name: 'Solana',
              amount: 10,
              priceUsd: 57.75,
              valueUsd: 577.5,
              change24h: 1,
              coingeckoId: 'solana',
            },
            {
              mint: 'b',
              symbol: 'JUP',
              name: 'Jupiter',
              amount: 900,
              priceUsd: 0.73,
              valueUsd: 657,
              change24h: 2,
              coingeckoId: null,
            },
          ],
        }),
      }),
    )
    expect(result.text).toContain('Your watched mainnet wallet is worth about $1,234.50, across 2 tokens.')
    expect(result.text).toContain('Largest: SOL, $577.50; JUP, $657.00.')
  })

  it('answers price questions in spoken units', async () => {
    expect((await answer(parseIntent('How is SOL doing today?'), ctx())).text).toBe(
      'Solana, SOL, is $57.75, down 5.1 percent in the last 24 hours.',
    )
    expect((await answer(parseIntent('price of bonk'), ctx())).text).toBe(
      'Bonk, BONK, is $18.60 per million BONK, down 5.1 percent in the last 24 hours.',
    )
  })

  it('searches CoinGecko for tokens it does not know', async () => {
    const searchCoins = vi.fn(async () => [{ id: 'popcat', name: 'Popcat', symbol: 'POPCAT' }])
    const result = await answer(parseIntent('what is the price of popcat'), ctx({ searchCoins }))
    expect(searchCoins).toHaveBeenCalledWith('popcat')
    expect(result.text).toMatch(/^Popcat, POPCAT, is \$57\.75/)
  })

  it('hands charts and sends to the right screen', async () => {
    expect((await answer(parseIntent('play the chart'), ctx())).action).toEqual({
      type: 'chart',
      id: 'solana',
      symbol: 'SOL',
      mint: assetById('solana')!.mint,
      days: 1,
    })
    expect((await answer(parseIntent('Send 0.1 SOL to Dana'), ctx())).action).toEqual({
      type: 'send',
      amountLamports: 100_000_000,
      recipient: 'dana',
    })
  })

  it('reads safety from onchain data', async () => {
    const result = await answer(parseIntent('Is BONK safe?'), ctx())
    expect(result.text).toMatch(/^Bonk: few warning signs\./)
    expect(result.text).toContain('No one can mint more or freeze tokens.')
  })

  it('reads recent activity with contact names', async () => {
    const result = await answer(
      parseIntent('read my recent transactions'),
      ctx({
        getActivity: async () => [
          { signature: 's1', time: now - 3_600_000, changeLamports: -100_005_000, counterparty: DANA, failed: false },
          {
            signature: 's2',
            time: now - 26 * 3_600_000,
            changeLamports: 1_000_000_000,
            counterparty: null,
            failed: false,
          },
        ],
      }),
    )
    expect(result.text).toBe(
      'Your last 2 transactions, newest first. Sent 0.100005 SOL to Dana at 8 PM, including the fee. Received 1 SOL yesterday at 7 PM.',
    )
  })

  it('asks for a wallet before wallet questions', async () => {
    expect((await answer(parseIntent('read my history'), ctx({ account: null }))).text).toContain(
      'No wallet is connected',
    )
    expect((await answer(parseIntent('show my address'), ctx({ account: null }))).text).toContain(
      'No wallet is connected',
    )
  })

  it('opens Receive when asked for the address', async () => {
    const result = await answer(parseIntent('Show my address'), ctx())
    expect(result.action).toEqual({ type: 'receive' })
    expect(result.text).toContain('Earshot tells you when money arrives')
  })
})

describe('describeActivity', () => {
  it('marks each transaction as received, sent, failed or unchanged', () => {
    const lines = describeActivity(
      [
        { signature: 'a', time: now - 3_600_000, changeLamports: 500_000_000, counterparty: DANA, failed: false },
        { signature: 'b', time: now - 7_200_000, changeLamports: -100_005_000, counterparty: DANA, failed: false },
        { signature: 'c', time: now - 9_000_000, changeLamports: -5000, counterparty: null, failed: true },
        { signature: 'd', time: null, changeLamports: -5000, counterparty: null, failed: false },
        { signature: 'e', time: now - 10_800_000, changeLamports: 0, counterparty: null, failed: false },
      ],
      (address) => (address === DANA ? 'Dana' : undefined),
      now,
    )
    expect(lines.map((line) => line.signal)).toEqual(['received', 'sent', 'critical', 'sent', 'flat'])
    expect(lines.map((line) => line.title)).toEqual(['Received', 'Sent', 'Failed', 'Paid out', 'No change'])
    expect(lines[0]).toEqual({
      signature: 'a',
      signal: 'received',
      title: 'Received',
      detail: '0.5 SOL from Dana at 8 PM',
      text: 'Received 0.5 SOL from Dana at 8 PM.',
    })
    expect(lines[1].detail).toBe('0.100005 SOL to Dana at 7 PM, including the fee')
    expect(lines[2].text).toBe('A transaction at 6:30 PM failed.')
    expect(lines[3].text).toBe('A transaction at an unknown time changed your balance by 0.000005 SOL.')
  })
})

describe('chartAnswer', () => {
  it('says when there is no data', () => {
    expect(chartAnswer([], 'SOL', 1)).toBe('CoinGecko returned no chart data for SOL.')
  })

  it('describes a week', () => {
    const candles: Candle[] = [
      { t: now - 2 * 86_400_000, o: 50, h: 52, l: 49, c: 51 },
      { t: now - 86_400_000, o: 51, h: 56, l: 50, c: 55 },
    ]
    expect(chartAnswer(candles, 'SOL', 7, now)).toMatch(
      /^SOL over the last 7 days: up 10 percent, from \$50.00 to \$55.00\./,
    )
  })
})
