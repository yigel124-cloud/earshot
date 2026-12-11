import { describe, expect, it } from 'vitest'
import {
  buildPresignSummary,
  buildReceipt,
  findLookalike,
  parseSolAmount,
  parseUsdAmount,
  plainSol,
  repeatsRecent,
  usdToLamports,
  type PresignInput,
} from '@/lib/presign'

const ME = '8uVuUez2AiRnDa44LxF2H6a8G2fTwfrCKYx7L5xp9W5u'
const DANA = '8tGaEo4DvWhmtWzDEgbWX673tgR6M3hW7xa2qHxG5R2z'
// Not Dana: a different address made to end, or begin, like hers.
const ENDS_LIKE_DANA = '3Kq9hYb2ZtWnVx7UuJm4sPd6cRf8eLg1AoBiTyH5R2z'.padEnd(44, '1').slice(0, 40) + '5R2z'
const STARTS_LIKE_DANA = '8tGa' + '7YWHMfk9JZe5LMKWyKxWYGSTZDSeeTuvgRxKPnMpDx'.slice(0, 40)
const STRANGER = 'FwR3PbjS5iyqzLiLugrBqKSa5EKZ4vK9SKs7eQXtT59f'

const base: PresignInput = {
  recipient: { address: DANA, contactName: 'Dana' },
  amountLamports: 100_000_000,
  solPriceUsd: 57.75,
  feeLamports: 5000,
  balanceLamports: 2_000_000_000,
  recipientLamports: 1_000_000,
  knownRecipient: true,
  known: [{ name: 'Dana', address: DANA }],
  senderAddress: ME,
  cluster: 'devnet',
}

describe('look-alike addresses', () => {
  it('trusts an address that is itself known, and ignores unrelated ones', () => {
    expect(findLookalike(DANA, [{ name: 'Dana', address: DANA }])).toBeNull()
    expect(findLookalike(STRANGER, [{ name: 'Dana', address: DANA }])).toBeNull()
  })

  it('catches an address that ends or starts like a known one', () => {
    expect(findLookalike(ENDS_LIKE_DANA, [{ name: 'Dana', address: DANA }])).toMatchObject({
      name: 'Dana',
      match: 'end',
    })
    expect(findLookalike(STARTS_LIKE_DANA, [{ address: DANA }])).toMatchObject({ match: 'start' })
  })

  it('blocks the send, because the spoken last four characters would sound right', () => {
    const summary = buildPresignSummary({ ...base, recipient: { address: ENDS_LIKE_DANA }, knownRecipient: false })
    expect(summary.canSend).toBe(false)
    expect(summary.warnings[0]).toEqual({
      level: 'stop',
      text: 'This address ends with the same four characters as Dana’s address, but it is a different address. Look-alike addresses are a common scam, so Earshot will not send to it. If it really is new, save it as a contact first.',
    })
    // The look-alike warning replaces the plain "first time" check instead of adding to it.
    expect(summary.warnings.some((warning) => warning.text.includes('have not sent to this address'))).toBe(false)
  })

  it('also compares against the sender’s own address and addresses only sent to', () => {
    const likeMe = ME.slice(0, 4) + STRANGER.slice(4)
    const own = buildPresignSummary({ ...base, recipient: { address: likeMe }, knownRecipient: false, known: [] })
    expect(own.warnings[0].text).toContain('starts with the same four characters as your own address')
    const sentBefore = buildPresignSummary({
      ...base,
      recipient: { address: ENDS_LIKE_DANA },
      knownRecipient: false,
      known: [{ address: DANA }],
    })
    expect(sentBefore.warnings[0].text).toContain('an address you have sent to before')
  })
})

describe('names that come from a payment request', () => {
  it('reads both ends of an unnamed address and never treats the request’s label as a contact', () => {
    const summary = buildPresignSummary({
      ...base,
      recipient: { address: STRANGER, requestLabel: 'Coffee cart' },
      knownRecipient: false,
    })
    expect(summary.recipientName).toBe('an address')
    expect(summary.lines[1].value).toBe(
      'an address, starting with capital F, w, capital R, 3 and ending in capital T, 5, 9, f',
    )
    expect(summary.warnings.map((warning) => warning.text)).toContain(
      'The request calls itself “Coffee cart”. That name comes from the request itself; Earshot cannot confirm who it belongs to.',
    )
  })

  it('says so when a request uses a saved contact’s name with a different address', () => {
    const summary = buildPresignSummary({
      ...base,
      recipient: { address: STRANGER, requestLabel: 'dana' },
      knownRecipient: false,
    })
    expect(summary.warnings.map((warning) => warning.text)).toContain(
      'The request says it is for Dana, but this is not the address you saved for Dana.',
    )
  })
})

describe('amounts in dollars', () => {
  it('parses what people type', () => {
    expect(parseUsdAmount('$5')).toBe(5)
    expect(parseUsdAmount(' 5.50 ')).toBe(5.5)
    expect(parseUsdAmount('1,250 dollars')).toBe(1250)
    expect(parseUsdAmount('five')).toBeNull()
    expect(parseUsdAmount('-3')).toBeNull()
  })

  it('converts at the live price and refuses without one', () => {
    expect(usdToLamports(5, 50)).toBe(100_000_000)
    expect(usdToLamports(5, 57.75)).toBe(86_580_087)
    expect(usdToLamports(5, null)).toBeNull()
    expect(usdToLamports(5, 0)).toBeNull()
  })

  it('shows the price the dollar value came from, and when CoinGecko last updated it', () => {
    const now = new Date(2026, 11, 11, 15, 0).getTime()
    const summary = buildPresignSummary({ ...base, priceAt: new Date(2026, 11, 11, 14, 58).getTime(), now })
    expect(summary.lines.find((line) => line.label === 'Price used')?.value).toBe('1 SOL = $57.75, CoinGecko, 2:58 PM')
  })
})

describe('amounts that come from a payment request', () => {
  it('writes them as plain digits, never as an exponent', () => {
    expect(plainSol(1.5)).toBe('1.5')
    expect(plainSol(2)).toBe('2')
    expect(plainSol(10)).toBe('10')
    expect(plainSol(0.0000001)).toBe('0.0000001')
    expect(plainSol(0.1 + 0.2)).toBe('0.3')
  })

  it('gives text that reads back as the same number of lamports', () => {
    for (const [sol, lamports] of [
      [1.5, 1_500_000_000],
      [0.0000001, 100],
      [0.000000001, 1],
      [1234.5, 1_234_500_000_000],
    ]) {
      expect(parseSolAmount(plainSol(sol))).toBe(lamports)
    }
  })

  it('gives nothing for an amount that is not a number or is negative', () => {
    expect(plainSol(Number.NaN)).toBe('')
    expect(plainSol(-1)).toBe('')
  })
})

describe('sending twice by accident', () => {
  it('questions the same amount to the same address within two minutes', () => {
    const last = { address: DANA, lamports: 100_000_000, at: 1_000_000 }
    expect(repeatsRecent(last, DANA, 100_000_000, 1_060_000)).toBe(true)
    expect(repeatsRecent(last, DANA, 100_000_000, 1_130_000)).toBe(false)
    expect(repeatsRecent(last, DANA, 200_000_000, 1_060_000)).toBe(false)
    expect(repeatsRecent(last, STRANGER, 100_000_000, 1_060_000)).toBe(false)
    expect(repeatsRecent(null, DANA, 100_000_000, 1_060_000)).toBe(false)
    const summary = buildPresignSummary({ ...base, repeatsRecentSend: true })
    expect(summary.canSend).toBe(true)
    expect(summary.spoken).toContain('You sent this same amount to this address a moment ago.')
  })
})

describe('buildReceipt', () => {
  const sent = {
    amountLamports: 100_000_000,
    recipientName: 'Dana',
    recipientAddress: DANA,
    feeLamports: 5000,
    solPriceUsd: 57.75,
    cluster: 'devnet',
    at: new Date(2026, 11, 11, 15, 4).getTime(),
    now: new Date(2026, 11, 11, 15, 4, 30).getTime(),
  }

  it('gives each outcome its own signal, title and words', () => {
    const confirmed = buildReceipt({ ...sent, outcome: 'confirmed' })
    expect(confirmed).toMatchObject({ signal: 'good', title: 'Confirmed', spoken: 'Confirmed. 0.1 SOL went to Dana.' })
    expect(confirmed.lines).toEqual([
      { label: 'Sent', value: '0.1 SOL (about $5.78)' },
      { label: 'To', value: 'Dana, ending in 5, capital R, 2, z' },
      { label: 'Network fee', value: '0.000005 SOL' },
      { label: 'When', value: '3:04 PM' },
      { label: 'Network', value: 'devnet' },
    ])
    const failed = buildReceipt({ ...sent, outcome: 'failed' })
    expect(failed).toMatchObject({ signal: 'critical', title: 'Failed' })
    expect(failed.spoken).toContain('did not go to Dana')
    const pending = buildReceipt({ ...sent, outcome: 'unconfirmed' })
    expect(pending).toMatchObject({ signal: 'caution', title: 'Not confirmed yet' })
    expect(pending.spoken).toContain('Do not send again now')
  })
})
