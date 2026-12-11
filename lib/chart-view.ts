// Geometry for the chart Earshot draws. The usual crypto chart paints rising candles green and
// falling ones red, which is the one thing a red-green colour-blind person cannot use. Here the
// direction is in the shape: a hollow candle rose, a solid candle fell. Colour (blue and
// orange) only repeats it.
//
// Candles are merged into at most `maxBars` thick bars so that hollow and solid stay easy to
// tell apart on a small screen and at low vision. The sound and the point-by-point explorer
// still use every candle.

import type { Candle } from '@/lib/chart'

export interface Bar {
  o: number
  h: number
  l: number
  c: number
  /** Close time of the last candle in the bar. */
  t: number
  /** Index of the first and last source candle. */
  from: number
  to: number
}

export type Direction = 'rise' | 'fall' | 'flat'

export interface BarBox {
  direction: Direction
  /** Top edge and height of the high-low wick, in percent of the plot height. */
  wickTop: number
  wickHeight: number
  /** Top edge and height of the open-close body, in percent of the plot height. */
  bodyTop: number
  bodyHeight: number
}

export function groupCandles(candles: Candle[], maxBars = 24): Bar[] {
  if (!candles.length) return []
  const per = Math.max(1, Math.ceil(candles.length / maxBars))
  const bars: Bar[] = []
  for (let from = 0; from < candles.length; from += per) {
    const group = candles.slice(from, from + per)
    bars.push({
      o: group[0].o,
      h: Math.max(...group.map((candle) => candle.h)),
      l: Math.min(...group.map((candle) => candle.l)),
      c: group[group.length - 1].c,
      t: group[group.length - 1].t,
      from,
      to: from + group.length - 1,
    })
  }
  return bars
}

export function directionOf(bar: { o: number; c: number }): Direction {
  if (bar.c > bar.o) return 'rise'
  if (bar.c < bar.o) return 'fall'
  return 'flat'
}

/** Where each bar's wick and body go. `pad` is the empty margin above and below, in percent. */
export function layoutBars(bars: Bar[], pad = 5): { boxes: BarBox[]; low: number; high: number } {
  if (!bars.length) return { boxes: [], low: 0, high: 0 }
  const high = Math.max(...bars.map((bar) => bar.h))
  const low = Math.min(...bars.map((bar) => bar.l))
  const span = high - low
  const y = (value: number) => (span > 0 ? pad + ((high - value) / span) * (100 - 2 * pad) : 50)
  const boxes = bars.map((bar) => {
    const top = y(Math.max(bar.o, bar.c))
    const bottom = y(Math.min(bar.o, bar.c))
    // A body is never thinner than this, so a candle that barely moved is still visible.
    const bodyHeight = Math.max(bottom - top, 1.6)
    return {
      direction: directionOf(bar),
      wickTop: y(bar.h),
      wickHeight: Math.max(y(bar.l) - y(bar.h), 0),
      bodyTop: Math.min(top, 100 - bodyHeight),
      bodyHeight,
    }
  })
  return { boxes, low, high }
}

/**
 * Where a bar closed, in percent of the plot height: the bottom of a body that fell, and
 * otherwise its top. The scale beside the chart marks this level for the bar being read.
 */
export function closeLevel(box: BarBox): number {
  return box.direction === 'fall' ? box.bodyTop + box.bodyHeight : box.bodyTop
}

/** The bar under a touch at `x` in a plot `width` wide. */
export function barAt(x: number, width: number, count: number): number {
  if (!(width > 0) || count <= 0) return 0
  return Math.min(count - 1, Math.max(0, Math.floor((x / width) * count)))
}

/** The bar that holds source candle `index`. */
export function barOfCandle(index: number, bars: Bar[]): number {
  const found = bars.findIndex((bar) => index >= bar.from && index <= bar.to)
  return found === -1 ? Math.max(0, bars.length - 1) : found
}
