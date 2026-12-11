// Plays a signal: its sound and its vibration together (see lib/signals.ts), then, when there
// are words to go with it, says them. Sounds can be turned off in Settings; the vibration and
// the words stay.

import { Vibration } from 'react-native'
import { playWav, stopSound } from '@/lib/audio'
import { SIGNALS, soundLength, type SignalId } from '@/lib/signals'
import { notesToWav } from '@/lib/sonify'
import { say, stopSpeaking } from '@/lib/speech'

let soundsOn = true

export function configureFeedback(options: { sounds?: boolean }) {
  if (options.sounds !== undefined) soundsOn = options.sounds
}

/** Sound and vibration for a signal. Never throws: a phone that cannot play it stays silent. */
export async function signal(id: SignalId): Promise<void> {
  const { notes, vibration } = SIGNALS[id]
  try {
    if (soundsOn && notes.length) {
      await playWav(notesToWav(notes), `signal-${id}`, { vibration, fallbackMs: soundLength(notes) + 400 })
    } else if (vibration.length) {
      Vibration.vibrate(vibration)
    }
  } catch {
    if (vibration.length) Vibration.vibrate(vibration)
  }
}

/** Counts announcements, so one that is still playing its sound can tell it has been replaced. */
let newest = 0

/**
 * A signal, then the words that explain it. A newer announcement replaces an older one that has
 * not reached its words yet: "confirmed" is never followed by a late "waiting for confirmation".
 */
export async function announce(id: SignalId, text: string): Promise<void> {
  newest += 1
  const mine = newest
  await signal(id)
  if (mine !== newest) return
  await say(text)
}

/**
 * Stops Earshot's own sound and voice and drops words still waiting behind a signal. Called
 * before the wallet app opens, so Earshot does not talk over the wallet's own screen.
 */
export function quiet(): void {
  newest += 1
  stopSound()
  stopSpeaking()
}
