// Money is always an integer number of cents. This file is the only place
// where text becomes cents or cents become text.

// Optional "$", then either plain digits or digits grouped with commas
// ("1,234"), then an optional "." with one or two digits.
const AMOUNT_PATTERN = /^\$?(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?$/

/**
 * Turns what the user typed into a positive number of cents, or null if it
 * isn't a valid amount. Works on the digits as text, so no floating-point
 * math ever touches the value: "0.29" is 29 cents, not 28.999….
 */
export function parseAmount(input: string): number | null {
  const cents = parseCents(input)
  return cents !== null && cents > 0 ? cents : null
}

/**
 * Like parseAmount, but for one person's share in an exact split, where
 * zero is allowed and a blank box means zero.
 */
export function parseShareAmount(input: string): number | null {
  return input.trim() === '' ? 0 : parseCents(input)
}

/** Zero or more cents, or null if the text isn't an amount. */
function parseCents(input: string): number | null {
  const match = AMOUNT_PATTERN.exec(input.trim())
  if (!match) return null

  const whole = Number((match[1] ?? '').replaceAll(',', ''))
  const fraction = Number((match[2] ?? '').padEnd(2, '0'))
  const cents = whole * 100 + fraction
  return Number.isSafeInteger(cents) ? cents : null
}

/** Cents as plain text for an input box: 123456 -> "1234.56". */
export function centsToInput(cents: number): string {
  return `${Math.floor(cents / 100)}.${(cents % 100).toString().padStart(2, '0')}`
}

/**
 * Formats cents for display: formatAmount(123456, "$") is "$1,234.56".
 * Negative amounts get a leading minus: "-$12.50".
 */
export function formatAmount(cents: number, currency: string): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(cents)
  const whole = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const fraction = (abs % 100).toString().padStart(2, '0')
  return `${sign}${currency}${whole}.${fraction}`
}
