import { describe, expect, it } from 'vitest'
import type { Candle } from '@/lib/chart'
import { barAt, barOfCandle, closeLevel, directionOf, groupCandles, layoutBars } from '@/lib/chart-view'

function candle(t: number, o: number, h: number, l: number, c: number): Candle {
  return { t, o, h, l, c }
}

describe('groupCandles', () => {
  it('keeps a short chart as it is', () => {
    const candles = [candle(1, 10, 12, 9, 11), candle(2, 11, 11, 8, 9)]
    expect(groupCandles(candles)).toEqual([
      { o: 10, h: 12, l: 9, c: 11, t: 1, from: 0, to: 0 },
      { o: 11, h: 11, l: 8, c: 9, t: 2, from: 1, to: 1 },
    ])
  })

  it('merges neighbours into at most 24 bars: first open, last close, highest high, lowest low', () => {
    const candles = Array.from({ length: 48 }, (_, i) => candle(i, 100 + i, 102 + i, 99 + i, 101 + i))
    const bars = groupCandles(candles)
    expect(bars).toHaveLength(24)
    expect(bars[0]).toEqual({ o: 100, h: 103, l: 99, c: 102, t: 1, from: 0, to: 1 })
    expect(bars[23]).toMatchObject({ from: 46, to: 47, c: 148 })
    // 96 onchain candles become 24 bars of four.
    expect(groupCandles(Array.from({ length: 96 }, (_, i) => candle(i, 1, 1, 1, 1)))).toHaveLength(24)
    expect(groupCandles([])).toEqual([])
  })
})

describe('layoutBars', () => {
  it('puts the highest high at the top margin and the lowest low at the bottom one', () => {
    const { boxes, high, low } = layoutBars(groupCandles([candle(1, 10, 20, 10, 20), candle(2, 20, 20, 0, 5)]), 5)
    expect(high).toBe(20)
    expect(low).toBe(0)
    expect(boxes[0]).toMatchObject({ direction: 'rise', wickTop: 5, bodyTop: 5 })
    expect(boxes[0].bodyHeight).toBeCloseTo(45)
    expect(boxes[1].direction).toBe('fall')
    expect(boxes[1].wickTop + boxes[1].wickHeight).toBeCloseTo(95)
    expect(boxes[1].bodyTop).toBeCloseTo(5)
    expect(boxes[1].bodyHeight).toBeCloseTo(67.5)
  })

  it('keeps a candle that did not move visible, and centres a flat chart', () => {
    const { boxes } = layoutBars(groupCandles([candle(1, 5, 5, 5, 5), candle(2, 5, 5, 5, 5)]))
    expect(boxes[0]).toMatchObject({ direction: 'flat', wickTop: 50, wickHeight: 0 })
    expect(boxes[0].bodyHeight).toBeGreaterThan(1)
    expect(layoutBars([])).toEqual({ boxes: [], low: 0, high: 0 })
  })

  it('tells direction from open and close only', () => {
    expect(directionOf({ o: 1, c: 2 })).toBe('rise')
    expect(directionOf({ o: 2, c: 1 })).toBe('fall')
    expect(directionOf({ o: 2, c: 2 })).toBe('flat')
  })
})

describe('touch and cursor', () => {
  it('finds the bar under a finger and clamps at the edges', () => {
    expect(barAt(0, 240, 24)).toBe(0)
    expect(barAt(125, 240, 24)).toBe(12)
    expect(barAt(239.9, 240, 24)).toBe(23)
    expect(barAt(500, 240, 24)).toBe(23)
    expect(barAt(-20, 240, 24)).toBe(0)
    expect(barAt(10, 0, 24)).toBe(0)
  })

  it('finds the bar that holds a candle', () => {
    const bars = groupCandles(Array.from({ length: 48 }, (_, i) => candle(i, 1, 1, 1, 1)))
    expect(barOfCandle(0, bars)).toBe(0)
    expect(barOfCandle(47, bars)).toBe(23)
    expect(barOfCandle(21, bars)).toBe(10)
    expect(barOfCandle(999, bars)).toBe(23)
  })
})

describe('closeLevel', () => {
  it('is the bottom of a body that fell and the top of any other', () => {
    // High 20, low 10: every price sits between 5 and 95 percent of the plot, top to bottom.
    const { boxes } = layoutBars([
      { o: 12, h: 20, l: 10, c: 18, t: 1, from: 0, to: 0 },
      { o: 18, h: 19, l: 11, c: 12, t: 2, from: 1, to: 1 },
      { o: 15, h: 16, l: 14, c: 15, t: 3, from: 2, to: 2 },
    ])
    const at = (price: number) => 5 + ((20 - price) / 10) * 90
    expect(closeLevel(boxes[0])).toBeCloseTo(at(18))
    expect(closeLevel(boxes[1])).toBeCloseTo(at(12))
    expect(closeLevel(boxes[2])).toBeCloseTo(at(15))
  })
})
