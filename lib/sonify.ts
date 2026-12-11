// Turns a price chart into sound. Each candle's close becomes a pitch on a two-octave log
// scale (higher price, higher note) and the pitch glides from one candle to the next, so the
// shape of the chart is heard left to right. The largest moves get a short click (a bright
// one for a rise, a low one for a drop) and a matching vibration. When volume is known, a
// busier candle plays a little louder.
//
// The output is a 16-bit mono WAV, small enough to build on the phone in a few milliseconds.

import { bigMoves, type Candle, type ChartMove } from '@/lib/chart'

export interface SonifyOptions {
  /** Total length of the sweep. Defaults to about 120 ms per candle, between 3 and 6 seconds. */
  durationMs?: number
  sampleRate?: number
  /** Pitch of the lowest close. */
  lowHz?: number
  /** Pitch of the highest close. */
  highHz?: number
}

export interface SonifiedMark {
  /** Milliseconds from the start of the sound. */
  atMs: number
  direction: 'up' | 'down'
  move: ChartMove
}

export interface Sonified {
  wav: Uint8Array
  durationMs: number
  /** Pitch per candle, in the same order as the candles. */
  pitches: number[]
  marks: SonifiedMark[]
}

const LEAD_IN_MS = 150
const TAIL_MS = 250

export function pitchFor(value: number, min: number, max: number, lowHz: number, highHz: number): number {
  if (!(max > min)) return Math.sqrt(lowHz * highHz)
  const position = Math.min(1, Math.max(0, (value - min) / (max - min)))
  return lowHz * (highHz / lowHz) ** position
}

export function sonify(candles: Candle[], options: SonifyOptions = {}): Sonified {
  const sampleRate = options.sampleRate ?? 22_050
  const lowHz = options.lowHz ?? 220
  const highHz = options.highHz ?? 880
  const count = Math.max(candles.length, 1)
  const sweepMs = options.durationMs ?? Math.min(6000, Math.max(3000, count * 120))
  const durationMs = LEAD_IN_MS + sweepMs + TAIL_MS

  const closes = candles.map((candle) => candle.c)
  const min = Math.min(...closes)
  const max = Math.max(...closes)
  const pitches = closes.map((close) => pitchFor(close, min, max, lowHz, highHz))
  const maxVolume = Math.max(0, ...candles.map((candle) => candle.v ?? 0))
  const gains = candles.map((candle) => (maxVolume > 0 ? 0.6 + 0.4 * ((candle.v ?? 0) / maxVolume) : 0.85))

  const total = Math.round((durationMs / 1000) * sampleRate)
  const leadIn = Math.round((LEAD_IN_MS / 1000) * sampleRate)
  const sweep = Math.round((sweepMs / 1000) * sampleRate)
  const segment = sweep / count
  const samples = new Float32Array(total)

  // The tone: a sine with a little second harmonic, gliding between candle pitches.
  let phase = 0
  const fade = Math.round(0.03 * sampleRate)
  for (let i = 0; i < sweep; i++) {
    const position = i / segment
    const index = Math.min(count - 1, Math.floor(position))
    const next = Math.min(count - 1, index + 1)
    const blend = smoothstep(position - index)
    const frequency = candles.length ? pitches[index] + (pitches[next] - pitches[index]) * blend : 440
    const gain = candles.length ? gains[index] + (gains[next] - gains[index]) * blend : 0.85
    phase += (2 * Math.PI * frequency) / sampleRate
    const envelope = Math.min(1, i / fade, (sweep - i) / fade)
    samples[leadIn + i] = (Math.sin(phase) * 0.55 + Math.sin(2 * phase) * 0.12) * gain * envelope
  }

  // Clicks on the biggest moves.
  const marks: SonifiedMark[] = bigMoves(candles).map((move) => ({
    atMs: LEAD_IN_MS + (move.index / count) * sweepMs,
    direction: move.pct > 0 ? 'up' : 'down',
    move,
  }))
  for (const mark of marks) {
    const start = Math.round((mark.atMs / 1000) * sampleRate)
    const length = Math.round(0.045 * sampleRate)
    const frequency = mark.direction === 'up' ? 1760 : 330
    for (let i = 0; i < length && start + i < total; i++) {
      const decay = Math.exp(-i / (length / 5))
      samples[start + i] += Math.sin((2 * Math.PI * frequency * i) / sampleRate) * 0.45 * decay
    }
  }

  return { wav: encodeWav(samples, sampleRate), durationMs, pitches, marks }
}

/**
 * A vibration pattern for `Vibration.vibrate(pattern)`: alternating off and on durations in
 * milliseconds, starting with the wait before the first buzz. A rise is a short tap, a drop a
 * longer buzz, so the two can be told apart by touch.
 */
export function vibrationPattern(marks: SonifiedMark[]): number[] {
  const pattern: number[] = []
  let cursor = 0
  for (const mark of marks) {
    const on = mark.direction === 'up' ? 35 : 90
    const wait = Math.max(0, Math.round(mark.atMs - cursor))
    pattern.push(wait, on)
    cursor = mark.atMs + on
  }
  return pattern
}

/** A short tone, for stepping through a chart one candle at a time. */
export function tone(frequency: number, durationMs = 140, sampleRate = 22_050): Uint8Array {
  const total = Math.round((durationMs / 1000) * sampleRate)
  const fade = Math.round(0.012 * sampleRate)
  const samples = new Float32Array(total)
  for (let i = 0; i < total; i++) {
    const envelope = Math.min(1, i / fade, (total - i) / fade)
    const phase = (2 * Math.PI * frequency * i) / sampleRate
    samples[i] = (Math.sin(phase) * 0.55 + Math.sin(2 * phase) * 0.12) * envelope
  }
  return encodeWav(samples, sampleRate)
}

/**
 * A short run of notes as one sound, for Earshot's signals (lib/signals.ts). Same voice as
 * the chart: a sine with a little second harmonic. A note with `hz` 0 is a rest.
 */
export function notesToWav(notes: { hz: number; ms: number }[], sampleRate = 22_050): Uint8Array {
  const lengths = notes.map((note) => Math.round((note.ms / 1000) * sampleRate))
  const tail = Math.round(0.04 * sampleRate)
  const samples = new Float32Array(lengths.reduce((sum, length) => sum + length, 0) + tail)
  const fade = Math.round(0.008 * sampleRate)
  let offset = 0
  notes.forEach((note, n) => {
    const length = lengths[n]
    if (note.hz > 0) {
      for (let i = 0; i < length; i++) {
        const envelope = Math.min(1, i / fade, (length - i) / fade)
        const phase = (2 * Math.PI * note.hz * i) / sampleRate
        samples[offset + i] = (Math.sin(phase) * 0.5 + Math.sin(2 * phase) * 0.1) * envelope
      }
    }
    offset += length
  })
  return encodeWav(samples, sampleRate)
}

/** 16-bit PCM mono WAV. */
export function encodeWav(samples: Float32Array, sampleRate: number): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2)
  const view = new DataView(bytes.buffer)
  const ascii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) bytes[offset + i] = text.charCodeAt(i)
  }
  ascii(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  ascii(8, 'WAVE')
  ascii(12, 'fmt ')
  view.setUint32(16, 16, true) // fmt chunk size
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true) // byte rate
  view.setUint16(32, 2, true) // block align
  view.setUint16(34, 16, true) // bits per sample
  ascii(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(44 + i * 2, Math.round(clamped * 32_767), true)
  }
  return bytes
}

function smoothstep(x: number): number {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}
