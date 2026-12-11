import { describe, expect, it } from 'vitest'
import { changeSignal, rhythm, SIGNAL_ORDER, SIGNALS, soundLength } from '@/lib/signals'
import { notesToWav } from '@/lib/sonify'

const all = SIGNAL_ORDER.map((id) => SIGNALS[id])

describe('signals', () => {
  it('lists every signal once', () => {
    expect([...SIGNAL_ORDER].sort()).toEqual(Object.keys(SIGNALS).sort())
    for (const id of SIGNAL_ORDER) expect(SIGNALS[id].id).toBe(id)
  })

  it('gives every signal its own shape and its own word, so none depends on colour', () => {
    expect(new Set(all.map((signal) => signal.shape)).size).toBe(all.length)
    expect(new Set(all.map((signal) => signal.word)).size).toBe(all.length)
    expect(new Set(all.map((signal) => signal.shapeName)).size).toBe(all.length)
  })

  it('gives every vibration a rhythm that no other signal has', () => {
    const felt = all.filter((signal) => signal.vibration.length).map((signal) => rhythm(signal.vibration))
    expect(felt).toEqual([
      'short',
      'medium',
      'short short',
      'short short medium',
      'short short short',
      'medium medium',
      'long long',
    ])
    expect(new Set(felt).size).toBe(felt.length)
  })

  it('keeps sounds short and pairs every sound with a vibration', () => {
    for (const signal of all) {
      expect(soundLength(signal.notes)).toBeLessThanOrEqual(500)
      expect(signal.notes.length > 0).toBe(signal.vibration.length > 0)
    }
  })

  it('maps a change to rise, fall, flat or unknown', () => {
    expect(changeSignal(2.4)).toBe('rise')
    expect(changeSignal(-0.3)).toBe('fall')
    expect(changeSignal(0.01)).toBe('flat')
    expect(changeSignal(null)).toBe('unknown')
    expect(changeSignal(Number.NaN)).toBe('unknown')
  })
})

describe('notesToWav', () => {
  it('writes a WAV as long as its notes, with silence for a rest', () => {
    const rate = 8000
    const wav = notesToWav(SIGNALS.caution.notes, rate)
    const view = new DataView(wav.buffer)
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe('RIFF')
    const samples = view.getUint32(40, true) / 2
    // 110 ms + 60 ms rest + 110 ms, plus a 40 ms tail.
    expect(samples).toBe(880 + 480 + 880 + 320)
    const at = (index: number) => view.getInt16(44 + index * 2, true)
    const peak = (from: number, to: number) => {
      let max = 0
      for (let i = from; i < to; i++) max = Math.max(max, Math.abs(at(i)))
      return max
    }
    expect(peak(100, 800)).toBeGreaterThan(8000)
    expect(peak(900, 1340)).toBe(0)
    expect(peak(1460, 2200)).toBeGreaterThan(8000)
  })
})
