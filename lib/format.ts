// Formatting for the screen and for speech. They differ on purpose: a screen reader turns
// "$0.0000186" into a string of zeros, so tiny prices are spoken per million tokens, and
// percentages are spoken as "up" or "down" instead of a sign the listener has to catch.

const usd2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 })
const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

/** Price or value for display: $57.75, $12,345, $0.4321, $0.0000186. */
export function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  if (abs >= 10_000) return usd0.format(value)
  if (abs >= 1 || abs === 0) return usd2.format(value)
  if (abs >= 0.01) return `${value < 0 ? '-' : ''}$${abs.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')}`
  return `${value < 0 ? '-' : ''}$${abs.toPrecision(3).replace(/(\.\d*?)0+$/, '$1')}`
}

/** A dollar value said out loud: "$57.75", "43 cents", "1.2 million dollars". */
export function spokenUsd(value: number): string {
  if (!Number.isFinite(value)) return 'an unknown amount'
  const abs = Math.abs(value)
  const sign = value < 0 ? 'minus ' : ''
  if (abs >= 1_000_000_000) return `${sign}${trim(abs / 1_000_000_000, 2)} billion dollars`
  if (abs >= 1_000_000) return `${sign}${trim(abs / 1_000_000, 2)} million dollars`
  if (abs >= 10_000) return `${sign}${usd0.format(abs)}`
  if (abs >= 1) return `${sign}${usd2.format(abs)}`
  // Under ten cents keep one decimal, so a 2.4-cent token's chart points don't all sound alike.
  const cents = abs * 100 >= 9.95 ? String(Math.round(abs * 100)) : trim(abs * 100, 1)
  if (Number(cents) >= 1) return `${sign}${cents} ${cents === '1' ? 'cent' : 'cents'}`
  if (abs === 0) return 'zero dollars'
  return `${sign}less than one cent`
}

/**
 * A unit price said out loud. Prices under a cent are given per million tokens, which a
 * listener can hold in mind: "$18.60 per million BONK" instead of "$0.0000186".
 */
export function spokenUnitPrice(price: number, symbol: string): string {
  if (!Number.isFinite(price) || price <= 0) return `no price for ${symbol}`
  if (price >= 0.01) return spokenUsd(price)
  const perMillion = price * 1_000_000
  if (perMillion >= 0.01) return `${spokenUsd(perMillion)} per million ${symbol}`
  return `${spokenUsd(perMillion * 1_000_000)} per trillion ${symbol}`
}

/** "+2.4%" or "−5.1%" for display. */
export function formatPercent(pct: number): string {
  if (!Number.isFinite(pct)) return '—'
  const rounded = Math.abs(pct) < 10 ? pct.toFixed(1) : pct.toFixed(0)
  if (Number(rounded) === 0) return '0.0%'
  return `${pct > 0 ? '+' : '−'}${rounded.replace('-', '')}%`
}

/** "up 2.4 percent", "down 5.1 percent" or "about unchanged". */
export function spokenChange(pct: number): string {
  if (!Number.isFinite(pct)) return 'with no change data'
  const abs = Math.abs(pct)
  if (abs < 0.05) return 'about unchanged'
  const amount = abs < 10 ? abs.toFixed(1) : abs.toFixed(0)
  return `${pct > 0 ? 'up' : 'down'} ${amount} percent`
}

/** Token amount without trailing zeros, at most `maxDecimals` places: "1.5", "0.000005". */
export function formatAmount(amount: number, maxDecimals = 9): string {
  if (!Number.isFinite(amount)) return '—'
  if (amount !== 0 && Math.abs(amount) < 10 ** -maxDecimals) return amount.toExponential(2)
  const fixed = amount
    .toFixed(maxDecimals)
    .replace(/(\.\d*?)0+$/, '$1')
    .replace(/\.$/, '')
  const [whole, fraction] = fixed.split('.')
  const grouped = Number(whole).toLocaleString('en-US')
  return fraction ? `${grouped}.${fraction}` : grouped
}

/** A whole number of things: "1 token", "3 tokens". */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString('en-US')} ${count === 1 ? one : many}`
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

function clockOf(date: Date): string {
  const hour = date.getHours()
  const minutes = date.getMinutes()
  const h12 = hour % 12 === 0 ? 12 : hour % 12
  return `${h12}${minutes ? `:${String(minutes).padStart(2, '0')}` : ''} ${hour < 12 ? 'AM' : 'PM'}`
}

type Day = 'today' | 'yesterday' | 'week' | 'older'

function dayOf(time: number, now: number): Day {
  const today = new Date(now)
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  const dayMs = 86_400_000
  if (time >= startOfToday) return 'today'
  if (time >= startOfToday - dayMs) return 'yesterday'
  if (time >= startOfToday - 6 * dayMs) return 'week'
  return 'older'
}

/** A time label: "3 PM", "Yesterday 10 PM", "Tuesday 4 AM", "December 3, 4 AM". */
export function spokenClock(time: number, now: number = Date.now()): string {
  const date = new Date(time)
  const clock = clockOf(date)
  switch (dayOf(time, now)) {
    case 'today':
      return clock
    case 'yesterday':
      return `Yesterday ${clock}`
    case 'week':
      return `${WEEKDAYS[date.getDay()]} ${clock}`
    default:
      return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${clock}`
  }
}

/** When something happened, to follow a value: "at 3 PM", "yesterday at 10 PM", "on Tuesday at 4 AM". */
export function spokenWhen(time: number, now: number = Date.now()): string {
  const date = new Date(time)
  const clock = clockOf(date)
  switch (dayOf(time, now)) {
    case 'today':
      return `at ${clock}`
    case 'yesterday':
      return `yesterday at ${clock}`
    case 'week':
      return `on ${WEEKDAYS[date.getDay()]} at ${clock}`
    default:
      return `on ${MONTHS[date.getMonth()]} ${date.getDate()} at ${clock}`
  }
}

function trim(value: number, decimals: number): string {
  return value
    .toFixed(decimals)
    .replace(/(\.\d*?)0+$/, '$1')
    .replace(/\.$/, '')
}
