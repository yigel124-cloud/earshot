import { describe, expect, it } from 'vitest'
import {
  bigMoves,
  candlesFromCoinOhlc,
  candlesFromOnchainOhlcv,
  describeCandle,
  describeChart,
  summarize,
  type Candle,
} from '@/lib/chart'

const HOUR = 3_600_000
const now = new Date(2026, 11, 10, 21, 0).getTime()

function series(closes: number[], start = now - closes.length * HOUR): Candle[] {
  return closes.map((c, i) => ({ t: start + (i + 1) * HOUR, o: i ? closes[i - 1] : c, h: c * 1.001, l: c * 0.999, c }))
}

describe('parsing CoinGecko candles', () => {
  it('reads coin OHLC rows and drops malformed ones', () => {
    const candles = candlesFromCoinOhlc([
      [2000, 2, 3, 1, 2.5],
      [1000, 1, 2, 0.5, 2],
      [3000, 'x', 1, 1, 1],
    ])
    expect(candles.map((c) => c.t)).toEqual([1000, 2000])
  })

  it('reads onchain OHLCV, converting seconds and putting the oldest first', () => {
    const candles = candlesFromOnchainOhlcv({
      data: {
        attributes: {
          ohlcv_list: [
            [200, '2', 3, 1, 2.5, 99],
            [100, 1, 2, 0.5, 2, 10],
          ],
        },
      },
    })
    expect(candles).toEqual([
      { t: 100_000, o: 1, h: 2, l: 0.5, c: 2, v: 10 },
      { t: 200_000, o: 2, h: 3, l: 1, c: 2.5, v: 99 },
    ])
  })

  it('returns nothing for an unexpected shape', () => {
    expect(candlesFromCoinOhlc({ error: 'x' })).toEqual([])
    expect(candlesFromOnchainOhlcv(null)).toEqual([])
  })
})

describe('summarize', () => {
  it('finds open, close, extremes and the biggest move', () => {
    const candles = series([100, 101, 99, 104, 103])
    const summary = summarize(candles)!
    expect(summary.open).toBe(100)
    expect(summary.close).toBe(103)
    expect(summary.changePct).toBeCloseTo(3)
    expect(summary.high).toBeCloseTo(104.104)
    expect(summary.highAt).toBe(candles[3].t)
    expect(summary.low).toBeCloseTo(98.901)
    expect(summary.biggestMove?.index).toBe(3)
    expect(summary.biggestMove?.pct).toBeCloseTo(5.05, 1)
  })

  it('returns null for no candles', () => {
    expect(summarize([])).toBeNull()
  })
})

describe('bigMoves', () => {
  it('marks only moves well above the typical one', () => {
    const closes = [100, 100.1, 100.2, 100.1, 103, 103.1, 103, 99, 99.1, 99.2]
    const moves = bigMoves(series(closes))
    expect(moves.map((m) => m.index)).toEqual([4, 7])
    expect(moves[0].pct).toBeGreaterThan(0)
    expect(moves[1].pct).toBeLessThan(0)
  })

  it('stays quiet on a calm chart', () => {
    expect(bigMoves(series([100, 100.05, 100.1, 100.05, 100.1, 100.12]))).toEqual([])
  })
})

describe('spoken descriptions', () => {
  it('describes the chart in listening order', () => {
    const summary = summarize(series([60.9, 61.2, 59.5, 57.75]))!
    const text = describeChart(summary, { symbol: 'SOL', rangeLabel: 'the last 24 hours', now })
    expect(text).toMatch(/^SOL over the last 24 hours: down 5\.2 percent, from \$60\.90 to \$57\.75\./)
    expect(text).toContain('High $61.26')
    expect(text).toContain('Low $57.69')
    expect(text).toContain('Biggest drop: 2.9 percent')
  })

  it('describes one candle against the one before', () => {
    const candles = series([100, 102])
    expect(describeCandle(candles, 1, 'SOL', now)).toBe('9 PM, $102.00, up 2.0 percent from the one before')
    expect(describeCandle(candles, 0, 'SOL', now)).toBe('8 PM, $100.00')
  })
})
