import type { Split } from './types.ts'

// Turns an expense's split into cents per member. Every function here
// returns shares that add up to exactly the expense total, or an error.
// `memberOrder` is the group's member ids in list order; it decides who
// gets leftover cents, so the same expense always splits the same way.

export type Shares = Record<string, number> // memberId -> cents

export type SplitResult =
  | { ok: true; shares: Shares }
  | { ok: false; error: string }

/** A whole percent in hundredths: 100% is 10,000. */
const FULL_PERCENT = 10_000

export function computeShares(
  totalCents: number,
  split: Split,
  memberOrder: string[],
): SplitResult {
  if (!Number.isSafeInteger(totalCents) || totalCents <= 0) {
    return { ok: false, error: 'The amount must be more than zero.' }
  }
  switch (split.mode) {
    case 'equal':
      return splitEqual(totalCents, split.memberIds, memberOrder)
    case 'exact':
      return splitExact(totalCents, split.shares, memberOrder)
    case 'percent':
      return splitPercent(totalCents, split.percents, memberOrder)
  }
}

/**
 * Divides the cents evenly. Leftover cents go one at a time to members in
 * group order: $10.00 three ways is 334, 333, 333.
 */
export function splitEqual(
  totalCents: number,
  memberIds: string[],
  memberOrder: string[],
): SplitResult {
  const ordered = inGroupOrder(memberIds, memberOrder)
  if (!ordered.ok) return ordered
  const ids = ordered.ids
  if (ids.length === 0) {
    return { ok: false, error: 'Choose at least one person to split with.' }
  }

  const base = Math.floor(totalCents / ids.length)
  const leftover = totalCents - base * ids.length
  const shares: Shares = {}
  ids.forEach((id, index) => {
    shares[id] = base + (index < leftover ? 1 : 0)
  })
  return { ok: true, shares }
}

/** Each person's share is typed in. They must add up to exactly the total. */
export function splitExact(
  totalCents: number,
  shares: Shares,
  memberOrder: string[],
): SplitResult {
  const ordered = inGroupOrder(Object.keys(shares), memberOrder)
  if (!ordered.ok) return ordered
  if (ordered.ids.length === 0) {
    return { ok: false, error: 'Enter at least one share.' }
  }

  const result: Shares = {}
  for (const id of ordered.ids) {
    const cents = shares[id] ?? 0
    if (!Number.isSafeInteger(cents) || cents < 0) {
      return { ok: false, error: 'Each share must be zero or more.' }
    }
    result[id] = cents
  }

  const remaining = exactRemaining(totalCents, result)
  if (remaining > 0) {
    return { ok: false, error: 'The shares add up to less than the total.' }
  }
  if (remaining < 0) {
    return { ok: false, error: 'The shares add up to more than the total.' }
  }
  return { ok: true, shares: result }
}

/**
 * Cents still to assign in an exact split: positive means some is left,
 * negative means the shares are over the total.
 */
export function exactRemaining(totalCents: number, shares: Shares): number {
  let assigned = 0
  for (const cents of Object.values(shares)) assigned += cents
  return totalCents - assigned
}

/**
 * Each person's percent is typed in, up to 2 decimals, adding up to exactly
 * 100. Each share is rounded down to whole cents, then the leftover cents go
 * one at a time to the members who lost the most in rounding (ties go by
 * group order).
 */
export function splitPercent(
  totalCents: number,
  percents: Record<string, number>,
  memberOrder: string[],
): SplitResult {
  const ordered = inGroupOrder(Object.keys(percents), memberOrder)
  if (!ordered.ok) return ordered
  if (ordered.ids.length === 0) {
    return { ok: false, error: 'Enter at least one percent.' }
  }

  // Work in hundredths of a percent so every step is whole-number math.
  const hundredths: Record<string, number> = {}
  for (const id of ordered.ids) {
    const value = percentToHundredths(percents[id] ?? 0)
    if (value === null) {
      return {
        ok: false,
        error: 'Each percent must be between 0 and 100, with up to 2 decimals.',
      }
    }
    hundredths[id] = value
  }

  const remaining = percentRemaining(percents)
  if (remaining !== 0) {
    return { ok: false, error: 'The percents must add up to exactly 100.' }
  }

  const shares: Shares = {}
  const remainders: { id: string; remainder: number; order: number }[] = []
  let assigned = 0
  ordered.ids.forEach((id, order) => {
    const exact = totalCents * (hundredths[id] ?? 0)
    const cents = Math.floor(exact / FULL_PERCENT)
    shares[id] = cents
    assigned += cents
    remainders.push({ id, remainder: exact % FULL_PERCENT, order })
  })

  remainders.sort((a, b) => b.remainder - a.remainder || a.order - b.order)
  let leftover = totalCents - assigned
  for (const { id } of remainders) {
    if (leftover === 0) break
    shares[id] = (shares[id] ?? 0) + 1
    leftover -= 1
  }
  return { ok: true, shares }
}

/**
 * Hundredths of a percent still to assign: 0 means the percents add up to
 * exactly 100. Positive means some is left, negative means over 100.
 * Invalid percents count as 0.
 */
export function percentRemaining(percents: Record<string, number>): number {
  let assigned = 0
  for (const percent of Object.values(percents)) {
    assigned += percentToHundredths(percent) ?? 0
  }
  return FULL_PERCENT - assigned
}

/**
 * 33.33 -> 3333. Returns null for anything outside 0–100 or with more than
 * 2 decimals.
 */
export function percentToHundredths(percent: number): number | null {
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) return null
  const hundredths = Math.round(percent * 100)
  // 33.33 * 100 is 3332.9999999999995 in floating point; anything that far
  // from a whole number really had a third decimal.
  if (Math.abs(percent * 100 - hundredths) > 1e-6) return null
  return hundredths
}

/**
 * What the user typed in a percent box: "33.33" or "33.33%". A blank box is
 * 0. Returns null for anything that isn't 0–100 with up to 2 decimals.
 */
export function parsePercentInput(input: string): number | null {
  const text = input.trim().replace(/%$/, '').trim()
  if (text === '') return 0
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(text)) return null
  const percent = Number(text)
  return percent <= 100 ? percent : null
}

/** Hundredths of a percent for display, no sign: 1250 -> "12.5", 10000 -> "100". */
export function formatHundredths(hundredths: number): string {
  const abs = Math.abs(hundredths)
  const whole = Math.floor(abs / 100)
  const fraction = abs % 100
  if (fraction === 0) return `${whole}`
  return `${whole}.${fraction.toString().padStart(2, '0').replace(/0$/, '')}`
}

/** Sorts ids into group order, rejecting unknown or repeated ids. */
function inGroupOrder(
  ids: string[],
  memberOrder: string[],
): { ok: true; ids: string[] } | { ok: false; error: string } {
  const wanted = new Set(ids)
  if (wanted.size !== ids.length) {
    return { ok: false, error: 'A person is listed twice.' }
  }
  const ordered = memberOrder.filter((id) => wanted.has(id))
  if (ordered.length !== ids.length) {
    return { ok: false, error: 'The split includes someone who isn’t in the group.' }
  }
  return { ok: true, ids: ordered }
}
