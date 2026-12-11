// Candles from CoinGecko, and the facts a listener needs from a chart: where it started and
// ended, the high and the low and when they happened, and the biggest single move.

import { spokenChange, spokenClock, spokenUnitPrice, spokenWhen } from '@/lib/format'

export interface Candle {
  /** Close time of the candle, in milliseconds. */
  t: number
  o: number
  h: number
  l: number
  c: number
  /** Volume in USD, when the source has it. */
  v?: number
}

/** `/coins/{id}/ohlc` rows: `[timestamp_ms, open, high, low, close]`, oldest first. */
export function candlesFromCoinOhlc(rows: unknown): Candle[] {
  if (!Array.isArray(rows)) return []
  return rows
    .filter((row): row is number[] => Array.isArray(row) && row.length >= 5 && row.every(Number.isFinite))
    .map(([t, o, h, l, c]) => ({ t, o, h, l, c }))
    .sort((a, b) => a.t - b.t)
}

/**
 * Onchain OHLCV: `data.attributes.ohlcv_list` rows `[timestamp_s, open, high, low, close,
 * volume]`, newest first.
 */
export function candlesFromOnchainOhlcv(response: unknown): Candle[] {
  const list = (response as { data?: { attributes?: { ohlcv_list?: unknown } } })?.data?.attributes?.ohlcv_list
  if (!Array.isArray(list)) return []
  return list
    .filter((row): row is number[] => Array.isArray(row) && row.length >= 6 && row.map(Number).every(Number.isFinite))
    .map((row) => row.map(Number))
    .map(([t, o, h, l, c, v]) => ({ t: t * 1000, o, h, l, c, v }))
    .sort((a, b) => a.t - b.t)
}

export interface ChartMove {
  /** Index of the candle where the move ends. */
  index: number
  at: number
  pct: number
}

export interface ChartSummary {
  open: number
  close: number
  high: number
  highAt: number
  low: number
  lowAt: number
  changePct: number
  /** The largest close-to-close move. */
  biggestMove: ChartMove | null
  start: number
  end: number
  count: number
}

export function summarize(candles: Candle[]): ChartSummary | null {
  if (candles.length === 0) return null
  let high = candles[0]
  let low = candles[0]
  for (const candle of candles) {
    if (candle.h > high.h) high = candle
    if (candle.l < low.l) low = candle
  }
  const moves = closeMoves(candles)
  const biggestMove = moves.reduce<ChartMove | null>(
    (best, move) => (!best || Math.abs(move.pct) > Math.abs(best.pct) ? move : best),
    null,
  )
  const open = candles[0].o
  const close = candles[candles.length - 1].c
  return {
    open,
    close,
    high: high.h,
    highAt: high.t,
    low: low.l,
    lowAt: low.t,
    changePct: open > 0 ? (close / open - 1) * 100 : 0,
    biggestMove,
    start: candles[0].t,
    end: candles[candles.length - 1].t,
    count: candles.length,
  }
}

/** Close-to-close moves, one per candle after the first. */
export function closeMoves(candles: Candle[]): ChartMove[] {
  const moves: ChartMove[] = []
  for (let i = 1; i < candles.length; i++) {
    const before = candles[i - 1].c
    if (before > 0) moves.push({ index: i, at: candles[i].t, pct: (candles[i].c / before - 1) * 100 })
  }
  return moves
}

/**
 * The moves worth marking with a tick: the largest few, and only those clearly bigger than
 * the chart's typical move, so a calm chart stays quiet.
 */
export function bigMoves(candles: Candle[], maxCount = 5): ChartMove[] {
  const moves = closeMoves(candles)
  if (moves.length < 3) return []
  const sizes = moves.map((move) => Math.abs(move.pct)).sort((a, b) => a - b)
  const median = sizes[Math.floor(sizes.length / 2)]
  const floor = Math.max(median * 2.5, 0.25)
  return moves
    .filter((move) => Math.abs(move.pct) >= floor)
    .sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct))
    .slice(0, maxCount)
    .sort((a, b) => a.index - b.index)
}

export interface DescribeOptions {
  /** What the chart is of, as it should be spoken: "SOL". */
  symbol: string
  /** "the last 24 hours", "the last 7 days". */
  rangeLabel: string
  now?: number
}

/** The spoken summary that follows the sound. */
export function describeChart(summary: ChartSummary, { symbol, rangeLabel, now = Date.now() }: DescribeOptions) {
  const price = (value: number) => spokenUnitPrice(value, symbol)
  const parts = [
    `${symbol} over ${rangeLabel}: ${spokenChange(summary.changePct)}, from ${price(summary.open)} to ${price(summary.close)}.`,
    `High ${price(summary.high)} ${spokenWhen(summary.highAt, now)}.`,
    `Low ${price(summary.low)} ${spokenWhen(summary.lowAt, now)}.`,
  ]
  const move = summary.biggestMove
  if (move && Math.abs(move.pct) >= 0.1) {
    const kind = move.pct > 0 ? 'rise' : 'drop'
    parts.push(`Biggest ${kind}: ${Math.abs(move.pct).toFixed(1)} percent, ${spokenWhen(move.at, now)}.`)
  }
  return parts.join(' ')
}

/** One candle as a screen reader value: "3 PM, $143.20, up 0.4 percent from the one before". */
export function describeCandle(candles: Candle[], index: number, symbol: string, now = Date.now()): string {
  const candle = candles[index]
  if (!candle) return ''
  const before = candles[index - 1]
  const change = before && before.c > 0 ? `, ${spokenChange((candle.c / before.c - 1) * 100)} from the one before` : ''
  return `${spokenClock(candle.t, now)}, ${spokenUnitPrice(candle.c, symbol)}${change}`
}
