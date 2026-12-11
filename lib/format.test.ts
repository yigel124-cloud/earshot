import { describe, expect, it } from 'vitest'
import {
  formatAmount,
  formatPercent,
  formatUsd,
  spokenChange,
  spokenClock,
  spokenUnitPrice,
  spokenUsd,
  spokenWhen,
} from '@/lib/format'

describe('formatUsd', () => {
  it('shows cents for ordinary prices and none for large values', () => {
    expect(formatUsd(57.75)).toBe('$57.75')
    expect(formatUsd(1234.5)).toBe('$1,234.50')
    expect(formatUsd(123456.78)).toBe('$123,457')
  })

  it('keeps significant digits for small prices', () => {
    expect(formatUsd(0.4321)).toBe('$0.4321')
    expect(formatUsd(0.0000186)).toBe('$0.0000186')
  })
})

describe('spokenUsd', () => {
  it('says cents under a dollar and words for millions', () => {
    expect(spokenUsd(0.43)).toBe('43 cents')
    expect(spokenUsd(0.0236)).toBe('2.4 cents')
    expect(spokenUsd(0.0997)).toBe('10 cents')
    expect(spokenUsd(0.01)).toBe('1 cent')
    expect(spokenUsd(0.0004)).toBe('less than one cent')
    expect(spokenUsd(57.75)).toBe('$57.75')
    expect(spokenUsd(12_300_000)).toBe('12.3 million dollars')
  })
})

describe('spokenUnitPrice', () => {
  it('gives sub-cent prices per million tokens', () => {
    expect(spokenUnitPrice(0.0000186, 'BONK')).toBe('$18.60 per million BONK')
    expect(spokenUnitPrice(57.75, 'SOL')).toBe('$57.75')
  })
})

describe('percentages', () => {
  it('formats with a sign for display and words for speech', () => {
    expect(formatPercent(2.44)).toBe('+2.4%')
    expect(formatPercent(-5.1)).toBe('−5.1%')
    expect(spokenChange(2.44)).toBe('up 2.4 percent')
    expect(spokenChange(-5.107)).toBe('down 5.1 percent')
    expect(spokenChange(0.01)).toBe('about unchanged')
  })
})

describe('formatAmount', () => {
  it('drops trailing zeros and groups thousands', () => {
    expect(formatAmount(1.5)).toBe('1.5')
    expect(formatAmount(0.000005)).toBe('0.000005')
    expect(formatAmount(12345.25)).toBe('12,345.25')
    expect(formatAmount(2)).toBe('2')
  })
})

describe('time phrases', () => {
  const now = new Date(2026, 11, 10, 21, 0).getTime()

  it('labels times relative to today', () => {
    expect(spokenClock(new Date(2026, 11, 10, 15, 0).getTime(), now)).toBe('3 PM')
    expect(spokenClock(new Date(2026, 11, 9, 22, 30).getTime(), now)).toBe('Yesterday 10:30 PM')
    expect(spokenClock(new Date(2026, 11, 8, 4, 0).getTime(), now)).toBe('Tuesday 4 AM')
    expect(spokenClock(new Date(2026, 10, 30, 0, 0).getTime(), now)).toBe('November 30, 12 AM')
  })

  it('phrases when something happened', () => {
    expect(spokenWhen(new Date(2026, 11, 10, 15, 0).getTime(), now)).toBe('at 3 PM')
    expect(spokenWhen(new Date(2026, 11, 9, 22, 0).getTime(), now)).toBe('yesterday at 10 PM')
    expect(spokenWhen(new Date(2026, 11, 8, 4, 0).getTime(), now)).toBe('on Tuesday at 4 AM')
  })
})
