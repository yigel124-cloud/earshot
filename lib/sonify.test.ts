import { describe, expect, it } from 'vitest'
import type { Candle } from '@/lib/chart'
import { encodeWav, pitchFor, sonify, tone, vibrationPattern } from '@/lib/sonify'

function candles(closes: number[], volumes?: number[]): Candle[] {
  return closes.map((c, i) => ({ t: i * 1000, o: c, h: c, l: c, c, v: volumes?.[i] }))
}

function header(wav: Uint8Array) {
  const view = new DataView(wav.buffer)
  const text = (offset: number) => String.fromCharCode(...wav.slice(offset, offset + 4))
  return {
    riff: text(0),
    wave: text(8),
    format: view.getUint16(20, true),
    channels: view.getUint16(22, true),
    rate: view.getUint32(24, true),
    bits: view.getUint16(34, true),
    dataBytes: view.getUint32(40, true),
  }
}

describe('pitchFor', () => {
  it('maps the range onto two octaves, log-spaced', () => {
    expect(pitchFor(10, 10, 20, 220, 880)).toBeCloseTo(220)
    expect(pitchFor(20, 10, 20, 220, 880)).toBeCloseTo(880)
    expect(pitchFor(15, 10, 20, 220, 880)).toBeCloseTo(440)
  })

  it('uses the middle pitch for a flat chart', () => {
    expect(pitchFor(5, 5, 5, 220, 880)).toBeCloseTo(440)
  })
})

describe('sonify', () => {
  it('writes a valid 16-bit mono WAV of the stated length', () => {
    const result = sonify(candles([1, 2, 3, 2, 1]), { durationMs: 3000, sampleRate: 8000 })
    const h = header(result.wav)
    expect(h).toMatchObject({ riff: 'RIFF', wave: 'WAVE', format: 1, channels: 1, rate: 8000, bits: 16 })
    expect(h.dataBytes).toBe(Math.round((result.durationMs / 1000) * 8000) * 2)
    expect(result.durationMs).toBe(3400)
  })

  it('rises in pitch when the price rises', () => {
    const { pitches } = sonify(candles([1, 2, 3]), { sampleRate: 8000 })
    expect(pitches[0]).toBeLessThan(pitches[1])
    expect(pitches[1]).toBeLessThan(pitches[2])
  })

  it('marks the big moves in time order with their direction', () => {
    const closes = [100, 100.1, 100.2, 100.1, 103, 103.1, 103, 99, 99.1, 99.2]
    const { marks, durationMs } = sonify(candles(closes), { durationMs: 4000, sampleRate: 8000 })
    expect(marks.map((m) => m.direction)).toEqual(['up', 'down'])
    expect(marks[0].atMs).toBeLessThan(marks[1].atMs)
    expect(marks[1].atMs).toBeLessThan(durationMs)
  })

  it('keeps samples inside the 16-bit range', () => {
    const { wav } = sonify(candles([1, 5, 1, 5, 1, 9, 1], [1, 9, 1, 9, 1, 9, 1]), { sampleRate: 8000 })
    const view = new DataView(wav.buffer)
    let peak = 0
    for (let i = 44; i < wav.length; i += 2) peak = Math.max(peak, Math.abs(view.getInt16(i, true)))
    expect(peak).toBeGreaterThan(5000)
    expect(peak).toBeLessThanOrEqual(32767)
  })
})

describe('vibrationPattern', () => {
  it('alternates waits and buzzes, a tap for a rise and a longer buzz for a drop', () => {
    const pattern = vibrationPattern([
      { atMs: 500, direction: 'up', move: { index: 1, at: 0, pct: 3 } },
      { atMs: 1500, direction: 'down', move: { index: 2, at: 0, pct: -3 } },
    ])
    expect(pattern).toEqual([500, 35, 965, 90])
  })
})

describe('tone and encodeWav', () => {
  it('produces short tones', () => {
    expect(header(tone(440, 100, 8000)).dataBytes).toBe(800 * 2)
  })

  it('clamps out-of-range samples', () => {
    const wav = encodeWav(new Float32Array([2, -2]), 8000)
    const view = new DataView(wav.buffer)
    expect(view.getInt16(44, true)).toBe(32767)
    expect(view.getInt16(46, true)).toBe(-32767)
  })
})
