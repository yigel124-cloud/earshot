// Plays the WAV files Earshot synthesises (lib/sonify.ts) and the matching vibrations.

import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio'
import { File, Paths } from 'expo-file-system'
import { Vibration } from 'react-native'

let current: AudioPlayer | null = null
let configured = false

async function configure() {
  if (configured) return
  configured = true
  // Duck other audio (and leave TalkBack's own channel alone) while a chart plays.
  await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: 'duckOthers' })
}

export function stopSound() {
  Vibration.cancel()
  if (current) {
    current.pause()
    current.remove()
    current = null
  }
}

/**
 * Plays a WAV and, optionally, a vibration pattern starting at the same moment. Resolves when
 * the sound ends (or after `fallbackMs`, in case the player never reports it).
 */
export async function playWav(
  wav: Uint8Array,
  name: string,
  options: { vibration?: number[]; fallbackMs?: number } = {},
): Promise<void> {
  stopSound()
  await configure()
  const file = new File(Paths.cache, `${name}.wav`)
  if (file.exists) file.delete()
  file.create()
  await file.write(wav)

  const player = createAudioPlayer({ uri: file.uri })
  current = player
  await new Promise<void>((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      subscription.remove()
      clearTimeout(timer)
      resolve()
    }
    const subscription = player.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) finish()
    })
    const timer = setTimeout(finish, options.fallbackMs ?? 10_000)
    player.play()
    if (options.vibration?.length) Vibration.vibrate(options.vibration)
  })
  if (current === player) {
    player.remove()
    current = null
  }
}
