import { beforeEach, describe, expect, it, vi } from 'vitest'
import { announce, configureFeedback, quiet, signal } from '@/lib/feedback'

const heard = vi.hoisted(() => ({
  /** What was spoken, in order. */
  spoken: [] as string[],
  /** Which sounds were started, in order. */
  sounds: [] as string[],
  /** Ends each sound that is still playing. */
  endSounds: [] as (() => void)[],
  stops: 0,
  /** When set, the player fails, as on a phone that cannot write or play the sound. */
  broken: false,
}))

vi.mock('@/lib/audio', () => ({
  playWav: (_wav: Uint8Array, name: string) =>
    new Promise<void>((resolve, reject) => {
      if (heard.broken) {
        reject(new Error('No audio output'))
        return
      }
      heard.sounds.push(name)
      heard.endSounds.push(resolve)
    }),
  stopSound: () => {
    heard.stops += 1
  },
}))

vi.mock('@/lib/speech', () => ({
  say: async (text: string) => {
    heard.spoken.push(text)
  },
  stopSpeaking: () => {
    heard.stops += 1
  },
}))

function endAllSounds() {
  for (const end of heard.endSounds.splice(0)) end()
}

beforeEach(() => {
  heard.spoken.length = 0
  heard.sounds.length = 0
  heard.endSounds.length = 0
  heard.stops = 0
  heard.broken = false
  configureFeedback({ sounds: true })
})

describe('announce', () => {
  it('plays the signal first and speaks when the sound has ended', async () => {
    const done = announce('good', 'Wallet connected.')
    await Promise.resolve()
    expect(heard.sounds).toEqual(['signal-good'])
    expect(heard.spoken).toEqual([])
    endAllSounds()
    await done
    expect(heard.spoken).toEqual(['Wallet connected.'])
  })

  it('drops the words of an older announcement once a newer one has started', async () => {
    const sent = announce('sent', 'Sent to the network. Waiting for confirmation.')
    const confirmed = announce('good', 'Confirmed. 0.1 SOL went to Dana.')
    await Promise.resolve()
    endAllSounds()
    await Promise.all([sent, confirmed])
    expect(heard.sounds).toEqual(['signal-sent', 'signal-good'])
    expect(heard.spoken).toEqual(['Confirmed. 0.1 SOL went to Dana.'])
  })

  it('still speaks when signal sounds are turned off', async () => {
    configureFeedback({ sounds: false })
    await announce('caution', 'Check the address.')
    expect(heard.sounds).toEqual([])
    expect(heard.spoken).toEqual(['Check the address.'])
  })
})

describe('quiet', () => {
  it('stops sound and voice and drops words that were still waiting', async () => {
    const pending = announce('caution', 'You have not sent to this address before.')
    await Promise.resolve()
    quiet()
    expect(heard.stops).toBe(2)
    endAllSounds()
    await pending
    expect(heard.spoken).toEqual([])
  })
})

describe('signal', () => {
  it('never throws when the phone cannot play the sound, and the words still come', async () => {
    heard.broken = true
    await expect(signal('critical')).resolves.toBeUndefined()
    await announce('critical', 'Cannot send. This address looks like Dana’s but is not.')
    expect(heard.sounds).toEqual([])
    expect(heard.spoken).toEqual(['Cannot send. This address looks like Dana’s but is not.'])
  })
})
