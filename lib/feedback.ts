// Plays a signal: its sound and its vibration together (see lib/signals.ts), then, when there
// are words to go with it, says them. Sounds can be turned off in Settings; the vibration and
// the words stay.

import { Vibration } from 'react-native'
import { playWav } from '@/lib/audio'
import { SIGNALS, soundLength, type SignalId } from '@/lib/signals'
import { notesToWav } from '@/lib/sonify'
import { say } from '@/lib/speech'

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

/** A signal, then the words that explain it. */
export async function announce(id: SignalId, text: string): Promise<void> {
  await signal(id)
  await say(text)
}
