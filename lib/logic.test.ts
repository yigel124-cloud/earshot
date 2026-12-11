import { describe, expect, it } from 'vitest'
import { parsePaymentRequest, shortAddress, spell, spokenAddress } from '@/lib/address'
import { assetById, findAsset } from '@/lib/assets'
import { EXAMPLES, normalize, parseIntent } from '@/lib/intents'
import { buildPresignSummary, parseSolAmount, type PresignInput } from '@/lib/presign'
import { assessSafety, safetyFacts } from '@/lib/safety'

const DANA = '8tGaEo4DvWhmtWzDEgbWX673tgR6M3hW7xa2qHxG5R2z'
const ME = '8uVuUez2AiRnDa44LxF2H6a8G2fTwfrCKYx7L5xp9W5u'

describe('addresses', () => {
  it('shortens for display and spells capitals out loud', () => {
    expect(shortAddress(DANA)).toBe('8tGa…5R2z')
    expect(spell('3Q2k')).toBe('3, capital Q, 2, k')
    expect(spokenAddress(DANA)).toBe('starting with 8, t, capital G, a and ending in 5, capital R, 2, z')
  })

  it('reads bare addresses and Solana Pay requests', () => {
    expect(parsePaymentRequest(` ${DANA} `)).toEqual({ recipient: DANA })
    expect(parsePaymentRequest(`solana:${DANA}?amount=0.25&label=Coffee%20cart&message=Thanks`)).toEqual({
      recipient: DANA,
      amount: 0.25,
      label: 'Coffee cart',
      message: 'Thanks',
    })
  })

  it('rejects malformed requests', () => {
    expect(parsePaymentRequest('hello')).toBeNull()
    expect(parsePaymentRequest(`solana:${DANA}?amount=-1`)).toBeNull()
    expect(parsePaymentRequest(`solana:${DANA}?spl-token=notamint`)).toBeNull()
    expect(parsePaymentRequest('solana:0OIl')).toBeNull()
  })
})

describe('assets', () => {
  it('finds tokens by whole words, preferring the longest alias', () => {
    expect(findAsset('how is soul doing')?.id).toBe('solana')
    expect(findAsset('is dog wif hat safe')?.symbol).toBe('WIF')
    expect(findAsset('solar panels')).toBeUndefined()
    expect(findAsset('bonkers')).toBeUndefined()
    expect(findAsset('price of $bonk')?.symbol).toBe('BONK')
    expect(assetById('seeker')?.symbol).toBe('SKR')
  })
})

describe('parseIntent', () => {
  it('normalizes spoken numbers', () => {
    expect(normalize('Send zero point one SOL to Dana.')).toBe('send 0.1 sol to dana')
    expect(normalize('send half a sol')).toBe('send 0.5 a sol')
  })

  it.each([
    ['What is my wallet worth?', 'worth'],
    ["What's my balance", 'worth'],
    ['Read my recent transactions', 'history'],
    ['Get test SOL', 'airdrop'],
    ['Show my address', 'receive'],
    ['How do I receive SOL?', 'receive'],
    ['show my QR code', 'receive'],
    ['help', 'help'],
    ['What can you do?', 'help'],
    ['blah blah', 'unknown'],
  ])('%s -> %s', (question, kind) => {
    expect(parseIntent(question).kind).toBe(kind)
  })

  it('understands every example offered on the Ask screen', () => {
    expect(EXAMPLES.map((example) => parseIntent(example).kind)).toEqual([
      'worth',
      'price',
      'chart',
      'safety',
      'receive',
    ])
  })

  it('reads price questions with the asset and range', () => {
    expect(parseIntent('How is SOL doing today?')).toMatchObject({ kind: 'price', asset: { id: 'solana' }, days: 1 })
    expect(parseIntent('How did Jupiter do this week')).toMatchObject({
      kind: 'price',
      asset: { symbol: 'JUP' },
      days: 7,
    })
    expect(parseIntent('What is the price of popcat')).toMatchObject({ kind: 'price', query: 'popcat' })
  })

  it('reads chart and safety questions', () => {
    expect(parseIntent('Play the SOL chart for this week')).toMatchObject({
      kind: 'chart',
      asset: { id: 'solana' },
      days: 7,
    })
    expect(parseIntent('Is BONK safe?')).toMatchObject({ kind: 'safety', asset: { symbol: 'BONK' } })
    expect(parseIntent('is popcat a scam')).toMatchObject({ kind: 'safety', query: 'popcat' })
  })

  it('reads send commands', () => {
    expect(parseIntent('Send 0.1 SOL to Dana')).toEqual({
      kind: 'send',
      amountLamports: 100_000_000,
      recipient: 'dana',
    })
    expect(parseIntent('send zero point five sol to dana.skr')).toEqual({
      kind: 'send',
      amountLamports: 500_000_000,
      recipient: 'dana skr',
    })
    expect(parseIntent('pay Dana')).toEqual({ kind: 'send', amountLamports: null, recipient: null })
  })
})

describe('parseSolAmount', () => {
  it('converts to lamports without floating-point drift', () => {
    expect(parseSolAmount('0.1')).toBe(100_000_000)
    expect(parseSolAmount('1.000000001 SOL')).toBe(1_000_000_001)
    expect(parseSolAmount('.5')).toBe(500_000_000)
    expect(parseSolAmount('1,000')).toBe(1_000_000_000_000)
    expect(parseSolAmount('0.0000000001')).toBeNull()
    expect(parseSolAmount('abc')).toBeNull()
  })
})

describe('buildPresignSummary', () => {
  const base: PresignInput = {
    recipient: { address: DANA, contactName: 'Dana' },
    amountLamports: 100_000_000,
    solPriceUsd: 57.75,
    feeLamports: 5000,
    balanceLamports: 2_000_000_000,
    recipientLamports: 1_000_000,
    knownRecipient: true,
    senderAddress: ME,
    cluster: 'devnet',
  }

  it('reads amount, value, recipient, fee and network in order', () => {
    const summary = buildPresignSummary(base)
    expect(summary.canSend).toBe(true)
    expect(summary.warnings).toEqual([])
    expect(summary.spoken).toBe(
      'You are about to send 0.1 SOL, worth about $5.78, to Dana, ending in 5, capital R, 2, z. ' +
        'Network fee: 0.000005 SOL, less than one cent. After this, about 1.9 SOL is left. On devnet. ' +
        'To go ahead, choose Confirm and sign. Your wallet will ask you to approve.',
    )
    expect(summary.lines.map((line) => line.label)).toEqual([
      'Send',
      'To',
      'Network fee',
      'Left after this',
      'Price used',
      'Network',
    ])
  })

  it('asks the user to check a new address and a large share of the balance', () => {
    const summary = buildPresignSummary({
      ...base,
      recipient: { address: DANA },
      knownRecipient: false,
      amountLamports: 1_500_000_000,
    })
    expect(summary.canSend).toBe(true)
    expect(summary.warnings.map((w) => w.text)).toEqual([
      'You have not sent to this address before. Check it with the person: it ends in 5, capital R, 2, z.',
      'This is 75 percent of your SOL balance.',
    ])
    expect(summary.spoken).toContain('2 things to check.')
  })

  it('stops a send the network would reject', () => {
    const broke = buildPresignSummary({ ...base, balanceLamports: 50_000_000 })
    expect(broke.canSend).toBe(false)
    expect(broke.spoken).toContain('Cannot send. Not enough SOL.')
    expect(broke.spoken).toContain('You can still choose Practice sign')
    const tooSmall = buildPresignSummary({ ...base, amountLamports: 100_000, recipientLamports: 0 })
    expect(tooSmall.canSend).toBe(false)
    expect(tooSmall.warnings[0].text).toContain('at least 0.00089088 SOL')
  })

  it('still speaks when the price is missing', () => {
    const summary = buildPresignSummary({ ...base, solPriceUsd: null })
    expect(summary.spoken.startsWith('You are about to send 0.1 SOL, to Dana')).toBe(true)
    expect(summary.warnings.some((w) => w.text.includes('dollar value is missing'))).toBe(true)
  })
})

describe('token safety', () => {
  const info = (attributes: Record<string, unknown>) => ({ data: { attributes } })

  it('reports serious signs first and keeps neutral facts apart', () => {
    const facts = safetyFacts(
      info({
        name: 'Rugcoin',
        symbol: 'RUG',
        gt_score: 22.4,
        mint_authority: 'yes',
        freeze_authority: 'no',
        is_honeypot: 'unknown',
        holders: { count: 120, distribution_percentage: { top_10: '91.5' } },
      }),
      { data: { attributes: { total_reserve_in_usd: '4200' } } },
    )
    const report = assessSafety(facts)
    expect(report.level).toBe('serious warning signs')
    expect(report.reasons[0]).toBe('Someone can still mint more of it, which can dilute holders.')
    expect(report.spoken).toMatch(/^Rugcoin, RUG: serious warning signs\./)
    expect(report.spoken).toContain('not advice')
  })

  it('treats stablecoin issuer rights as normal', () => {
    const report = assessSafety(
      safetyFacts(
        info({
          name: 'USDC',
          symbol: 'USDC',
          coingecko_coin_id: 'usd-coin',
          gt_score: 91,
          gt_verified: true,
          mint_authority: 'yes',
          freeze_authority: 'yes',
          holders: { count: 4_000_000, distribution_percentage: { top_10: '35' } },
        }),
        { data: { attributes: { total_reserve_in_usd: '250000000' } } },
      ),
    )
    expect(report.level).toBe('few warning signs')
    expect(report.facts).toContain('The issuer can freeze accounts, as is normal for a regulated stablecoin.')
    expect(report.spoken).toMatch(/^USDC: few warning signs\./)
  })

  it('says when there is not enough data', () => {
    expect(assessSafety(safetyFacts(info({ name: 'X' }), null)).level).toBe('not enough data')
  })

  it('names what the data does not say instead of treating it as good news', () => {
    const report = assessSafety(
      safetyFacts(
        info({ name: 'Rugcoin', symbol: 'RUG', mint_authority: 'no', freeze_authority: 'no', is_honeypot: 'unknown' }),
        {
          data: { attributes: { total_reserve_in_usd: '250000' } },
        },
      ),
    )
    expect(report.unknowns).toEqual(['whether it is a honeypot', 'how concentrated its holders are'])
    expect(report.spoken).toContain('Not known: whether it is a honeypot and how concentrated its holders are.')
    // The disclaimer stays the last thing said.
    expect(report.spoken.endsWith('This is a summary of public data, not advice.')).toBe(true)
    expect(report.serious).toEqual([])
    expect(report.caution).toEqual([])
  })
})
