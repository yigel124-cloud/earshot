// Earshot's signals. Each thing the app has to tell you (a price rose, a send is blocked, a
// payment arrived) is carried four ways at once: a shape, a word, a sound and a vibration.
// Colour is added on top for people who see it, and is never the only carrier. So the same
// signal reaches someone who cannot see the screen, someone who sees it without colour,
// someone who cannot hear the phone, and someone who has it in a pocket.
//
// The table is data, so it can be checked: lib/signals.test.ts makes sure no two signals share
// a shape, a word or a vibration rhythm.

export type SignalId =
  'rise' | 'fall' | 'flat' | 'good' | 'received' | 'sent' | 'waiting' | 'caution' | 'critical' | 'unknown'

export type Shape =
  | 'triangle-up'
  | 'triangle-down'
  | 'bar'
  | 'check'
  | 'arrow-in'
  | 'arrow-out'
  | 'ring'
  | 'diamond'
  | 'cross'
  | 'question'

/** Which palette colour a signal uses. `text` and `muted` are the neutral ones. */
export type SignalColour = 'rise' | 'fall' | 'good' | 'caution' | 'critical' | 'text' | 'muted'

export interface Note {
  /** Pitch in hertz; 0 is a rest. */
  hz: number
  ms: number
}

export interface Signal {
  id: SignalId
  shape: Shape
  colour: SignalColour
  /** The word shown next to the shape and spoken for it. */
  word: string
  /** What it means, for the Signals guide. */
  meaning: string
  /** How the shape looks, for people who cannot see it and want to describe it to someone. */
  shapeName: string
  /**
   * `Vibration.vibrate` pattern: wait, on, off, on, ... in milliseconds. Empty when the signal
   * is only ever shown, never played.
   */
  vibration: number[]
  /** Its sound, as notes. Empty when it has none. */
  notes: Note[]
}

const C5 = 523.25
const E5 = 659.25
const G5 = 783.99
const C6 = 1046.5
const A4 = 440
const G4 = 392
const C4 = 261.63

export const SIGNALS: Record<SignalId, Signal> = {
  rise: {
    id: 'rise',
    shape: 'triangle-up',
    colour: 'rise',
    word: 'Up',
    meaning: 'A price went up.',
    shapeName: 'a triangle pointing up',
    vibration: [0, 35],
    notes: [
      { hz: E5, ms: 70 },
      { hz: C6, ms: 110 },
    ],
  },
  fall: {
    id: 'fall',
    shape: 'triangle-down',
    colour: 'fall',
    word: 'Down',
    meaning: 'A price went down.',
    shapeName: 'a triangle pointing down',
    vibration: [0, 110],
    notes: [
      { hz: E5, ms: 70 },
      { hz: A4, ms: 130 },
    ],
  },
  flat: {
    id: 'flat',
    shape: 'bar',
    colour: 'muted',
    word: 'Unchanged',
    meaning: 'A price barely moved.',
    shapeName: 'a flat bar',
    vibration: [],
    notes: [],
  },
  good: {
    id: 'good',
    shape: 'check',
    colour: 'good',
    word: 'Done',
    meaning: 'It worked: confirmed, saved or connected.',
    shapeName: 'a tick in a circle',
    vibration: [0, 40, 80, 40],
    notes: [
      { hz: C5, ms: 90 },
      { hz: G5, ms: 150 },
    ],
  },
  received: {
    id: 'received',
    shape: 'arrow-in',
    colour: 'good',
    word: 'Received',
    meaning: 'Money arrived in your wallet.',
    shapeName: 'an arrow pointing down into a tray',
    vibration: [0, 40, 80, 40, 80, 180],
    notes: [
      { hz: C5, ms: 80 },
      { hz: E5, ms: 80 },
      { hz: G5, ms: 80 },
      { hz: C6, ms: 200 },
    ],
  },
  sent: {
    id: 'sent',
    shape: 'arrow-out',
    colour: 'text',
    word: 'Sent',
    meaning: 'Your wallet signed and the network has it. Not confirmed yet.',
    shapeName: 'an arrow pointing up out of a tray',
    vibration: [0, 25, 60, 25, 60, 25],
    notes: [{ hz: G5, ms: 90 }],
  },
  waiting: {
    id: 'waiting',
    shape: 'ring',
    colour: 'muted',
    word: 'Waiting',
    meaning: 'Earshot is waiting for your wallet or the network.',
    shapeName: 'an empty ring',
    vibration: [],
    notes: [],
  },
  caution: {
    id: 'caution',
    shape: 'diamond',
    colour: 'caution',
    word: 'Check',
    meaning: 'Something to check before you go on. You can still continue.',
    shapeName: 'a diamond with an exclamation mark',
    vibration: [0, 140, 100, 140],
    notes: [
      { hz: A4, ms: 110 },
      { hz: 0, ms: 60 },
      { hz: A4, ms: 110 },
    ],
  },
  critical: {
    id: 'critical',
    shape: 'cross',
    colour: 'critical',
    word: 'Stop',
    meaning: 'It failed or it is blocked. Nothing will be sent.',
    shapeName: 'a square with a cross',
    vibration: [0, 320, 120, 320],
    notes: [
      { hz: G4, ms: 160 },
      { hz: C4, ms: 260 },
    ],
  },
  unknown: {
    id: 'unknown',
    shape: 'question',
    colour: 'muted',
    word: 'Unknown',
    meaning: 'The data is missing. Earshot does not guess.',
    shapeName: 'a ring with a question mark',
    vibration: [],
    notes: [],
  },
}

export const SIGNAL_ORDER: SignalId[] = [
  'rise',
  'fall',
  'flat',
  'good',
  'received',
  'sent',
  'waiting',
  'caution',
  'critical',
  'unknown',
]

/** The signal for a percentage change. Under 0.05 percent counts as unchanged. */
export function changeSignal(pct: number | null | undefined): SignalId {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return 'unknown'
  if (Math.abs(pct) < 0.05) return 'flat'
  return pct > 0 ? 'rise' : 'fall'
}

/**
 * A vibration pattern as a rhythm a person can tell apart by touch: each buzz is short (under
 * 80 ms), medium or long (250 ms and over). "short short long" for a payment arriving.
 */
export function rhythm(pattern: number[]): string {
  const buzzes: string[] = []
  for (let i = 1; i < pattern.length; i += 2) {
    const on = pattern[i]
    buzzes.push(on < 80 ? 'short' : on >= 250 ? 'long' : 'medium')
  }
  return buzzes.join(' ')
}

/** Total length of a signal's sound in milliseconds. */
export function soundLength(notes: Note[]): number {
  return notes.reduce((sum, note) => sum + note.ms, 0)
}
