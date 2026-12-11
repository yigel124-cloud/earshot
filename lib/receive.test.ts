import { describe, expect, it } from 'vitest'
import { describeArrival, groupAddress } from '@/lib/receive'

describe('groupAddress', () => {
  it('splits an address into groups of four', () => {
    expect(groupAddress('8uVuUez2AiRnDa44LxF2H6a8G2fTwfrCKYx7L5xp9W5u')).toBe(
      '8uVu Uez2 AiRn Da44 LxF2 H6a8 G2fT wfrC KYx7 L5xp 9W5u',
    )
    expect(groupAddress('abcdefg')).toBe('abcd efg')
  })
})

describe('describeArrival', () => {
  const now = new Date(2026, 11, 11, 15, 4).getTime()

  it('says what arrived, what it is worth and the new balance', () => {
    const arrival = describeArrival(1_500_000_000, 2_000_000_000, 57.75, now)
    expect(arrival).toMatchObject({ lamports: 500_000_000, at: now })
    expect(arrival?.usd).toBeCloseTo(28.875)
    expect(arrival?.line).toBe('0.5 SOL, about $28.88, at 3:04 PM')
    expect(arrival?.spoken).toBe('Received 0.5 SOL, worth about $28.88. Your balance is now 2 SOL.')
  })

  it('still reports an arrival when the price is missing', () => {
    expect(describeArrival(0, 1_000_000_000, null, now)?.spoken).toBe('Received 1 SOL. Your balance is now 1 SOL.')
  })

  it('stays quiet on the first reading, on no change and when the balance goes down', () => {
    expect(describeArrival(undefined, 1_000_000_000, 57.75, now)).toBeNull()
    expect(describeArrival(1_000_000_000, undefined, 57.75, now)).toBeNull()
    expect(describeArrival(1_000_000_000, 1_000_000_000, 57.75, now)).toBeNull()
    expect(describeArrival(1_000_000_000, 900_000_000, 57.75, now)).toBeNull()
  })
})
