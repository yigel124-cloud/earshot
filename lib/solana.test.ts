import type { Client } from '@wallet-ui/react-native-kit'
import { describe, expect, it } from 'vitest'
import { getBalanceLamports, waitForConfirmation } from '@/lib/solana'

type Answer = { confirmationStatus?: string; err?: unknown } | null | Error

/** A client whose signature-status call gives the next answer in the list each time it is asked. */
function clientAnswering(answers: Answer[]): { client: Client; calls: () => number } {
  let calls = 0
  const client = {
    rpc: {
      getSignatureStatuses: () => ({
        send: async () => {
          const answer = answers[Math.min(calls, answers.length - 1)]
          calls += 1
          if (answer instanceof Error) throw answer
          return { value: [answer] }
        },
      }),
    },
  } as unknown as Client
  return { client, calls: () => calls }
}

describe('waitForConfirmation', () => {
  it('reports a confirmed transaction', async () => {
    const { client } = clientAnswering([null, { confirmationStatus: 'processed' }, { confirmationStatus: 'confirmed' }])
    expect(await waitForConfirmation(client, 'sig', 1000, 1)).toBe('confirmed')
  })

  it('reports a transaction the network rejected', async () => {
    const { client } = clientAnswering([{ confirmationStatus: 'processed', err: { InstructionError: [0, 'Custom'] } }])
    expect(await waitForConfirmation(client, 'sig', 1000, 1)).toBe('failed')
  })

  it('keeps asking when a request does not get through, instead of giving up or throwing', async () => {
    const { client, calls } = clientAnswering([
      new Error('Network request failed'),
      new Error('Network request failed'),
      { confirmationStatus: 'finalized' },
    ])
    expect(await waitForConfirmation(client, 'sig', 1000, 1)).toBe('confirmed')
    expect(calls()).toBe(3)
  })

  it('says it heard nothing, rather than failed, when the time runs out', async () => {
    const silent = clientAnswering([null])
    expect(await waitForConfirmation(silent.client, 'sig', 30, 1)).toBe('timeout')
    const offline = clientAnswering([new Error('Network request failed')])
    expect(await waitForConfirmation(offline.client, 'sig', 30, 1)).toBe('timeout')
  })
})

const ME = '8uVuUez2AiRnDa44LxF2H6a8G2fTwfrCKYx7L5xp9W5u'
const DANA = '8tGaEo4DvWhmtWzDEgbWX673tgR6M3hW7xa2qHxG5R2z'

/** A client whose balance call gives the next reading in the list for whichever account is asked about. */
function clientReading(readings: Record<string, [slot: number, lamports: number][]>): Client {
  const asked: Record<string, number> = {}
  return {
    rpc: {
      getBalance: (owner: string) => ({
        send: async () => {
          const list = readings[owner]
          const [slot, lamports] = list[Math.min(asked[owner] ?? 0, list.length - 1)]
          asked[owner] = (asked[owner] ?? 0) + 1
          return { context: { slot: BigInt(slot) }, value: BigInt(lamports) }
        },
      }),
    },
  } as unknown as Client
}

describe('getBalanceLamports', () => {
  it('follows the balance as newer slots report it, up or down', async () => {
    const client = clientReading({
      [ME]: [
        [100, 1_500_000_000],
        [105, 1_400_000_000],
        [110, 2_400_000_000],
      ],
    })
    expect(await getBalanceLamports(client, ME)).toBe(1_500_000_000)
    expect(await getBalanceLamports(client, ME)).toBe(1_400_000_000)
    expect(await getBalanceLamports(client, ME)).toBe(2_400_000_000)
  })

  it('drops an answer from a server that is behind, so a send is not followed by a false arrival', async () => {
    const client = clientReading({
      [ME]: [
        [100, 1_500_000_000],
        [105, 1_400_000_000],
        [103, 1_500_000_000],
        [106, 1_400_000_000],
      ],
    })
    expect(await getBalanceLamports(client, ME)).toBe(1_500_000_000)
    expect(await getBalanceLamports(client, ME)).toBe(1_400_000_000)
    expect(await getBalanceLamports(client, ME)).toBe(1_400_000_000)
    expect(await getBalanceLamports(client, ME)).toBe(1_400_000_000)
  })

  it('keeps each account and each client apart', async () => {
    const client = clientReading({ [ME]: [[200, 5]], [DANA]: [[100, 7]] })
    expect(await getBalanceLamports(client, ME)).toBe(5)
    expect(await getBalanceLamports(client, DANA)).toBe(7)
    const other = clientReading({ [ME]: [[50, 9]] })
    expect(await getBalanceLamports(other, ME)).toBe(9)
  })
})
