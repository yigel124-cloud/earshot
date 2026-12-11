// Speaking to the user. With TalkBack on, Earshot hands its words to TalkBack as an
// announcement, so they come in the user's own TalkBack voice and speed and never talk over
// it. With TalkBack off, it uses the phone's text-to-speech. The setting can force the app
// voice either way.

import * as Speech from 'expo-speech'
import { AccessibilityInfo } from 'react-native'

export type VoiceMode = 'auto' | 'app'

let screenReaderOn = false
let mode: VoiceMode = 'auto'
let rate = 1

void AccessibilityInfo.isScreenReaderEnabled()
  .then((enabled) => {
    screenReaderOn = enabled
  })
  .catch(() => undefined)
AccessibilityInfo.addEventListener('screenReaderChanged', (enabled) => {
  screenReaderOn = enabled
})

export function configureSpeech(options: { mode?: VoiceMode; rate?: number }) {
  if (options.mode) mode = options.mode
  if (options.rate) rate = options.rate
}

export function isScreenReaderOn(): boolean {
  return screenReaderOn
}

/** Whether `say` goes through TalkBack rather than the app's own voice. */
export function usesScreenReader(): boolean {
  return screenReaderOn && mode === 'auto'
}

/** Speak now, replacing anything the app was saying. Resolves when the app voice finishes. */
export function say(text: string): Promise<void> {
  if (!text) return Promise.resolve()
  if (usesScreenReader()) {
    AccessibilityInfo.announceForAccessibility(text)
    return Promise.resolve()
  }
  return new Promise((resolve) => {
    // Some phones have no text-to-speech engine and never report back; do not wait forever.
    const words = text.split(/\s+/).length
    const timer = setTimeout(resolve, 2000 + (words / 2.5 / rate) * 1000)
    const done = () => {
      clearTimeout(timer)
      resolve()
    }
    void Speech.stop()
    Speech.speak(text, { language: 'en-US', rate, onDone: done, onStopped: done, onError: done })
  })
}

export function stopSpeaking() {
  void Speech.stop()
}
