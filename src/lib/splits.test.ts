import { describe, expect, it } from 'vitest'
import {
  computeShares,
  exactRemaining,
  formatHundredths,
  parsePercentInput,
  percentRemaining,
  percentToHundredths,
  type SplitResult,
} from './splits.ts'

const members = ['alex', 'sam', 'jo', 'kim']

function sharesOf(result: SplitResult) {
  if (!result.ok) throw new Error(`Expected a split, got: ${result.error}`)
  return result.shares
}

function sum(shares: Record<string, number>) {
  return Object.values(shares).reduce((total, cents) => total + cents, 0)
}

describe('equal split', () => {
  it('splits evenly with no remainder', () => {
    const shares = sharesOf(
      computeShares(1200, { mode: 'equal', memberIds: ['alex', 'sam', 'jo'] }, members),
    )
    expect(shares).toEqual({ alex: 400, sam: 400, jo: 400 })
  })

  it('gives the extra cent to the first member: $10 three ways', () => {
    const shares = sharesOf(
      computeShares(1000, { mode: 'equal', memberIds: ['alex', 'sam', 'jo'] }, members),
    )
    expect(shares).toEqual({ alex: 334, sam: 333, jo: 333 })
    expect(sum(shares)).toBe(1000)
  })

  it('splits 1 cent among 3 people', () => {
    const shares = sharesOf(
      computeShares(1, { mode: 'equal', memberIds: ['alex', 'sam', 'jo'] }, members),
    )
    expect(shares).toEqual({ alex: 1, sam: 0, jo: 0 })
  })

  it('hands out leftover cents in group order, not the order they were picked', () => {
    const shares = sharesOf(
      computeShares(1001, { mode: 'equal', memberIds: ['kim', 'jo', 'sam'] }, members),
    )
    expect(shares).toEqual({ sam: 334, jo: 334, kim: 333 })
  })

  it('needs at least one person', () => {
    const result = computeShares(1000, { mode: 'equal', memberIds: [] }, members)
    expect(result.ok).toBe(false)
  })

  it('always adds up to the total', () => {
    for (let total = 1; total <= 500; total += 7) {
      for (let count = 1; count <= members.length; count++) {
        const memberIds = members.slice(0, count)
        const shares = sharesOf(computeShares(total, { mode: 'equal', memberIds }, members))
        expect(sum(shares)).toBe(total)
        const values = Object.values(shares)
        expect(Math.max(...values) - Math.min(...values)).toBeLessThanOrEqual(1)
      }
    }
  })
})

describe('exact split', () => {
  it('accepts shares that match the total', () => {
    const shares = sharesOf(
      computeShares(5000, { mode: 'exact', shares: { alex: 2000, sam: 3000 } }, members),
    )
    expect(shares).toEqual({ alex: 2000, sam: 3000 })
  })

  it('rejects shares that come up short', () => {
    const result = computeShares(5000, { mode: 'exact', shares: { alex: 2000, sam: 2500 } }, members)
    expect(result.ok).toBe(false)
  })

  it('rejects shares that go over', () => {
    const result = computeShares(5000, { mode: 'exact', shares: { alex: 2000, sam: 3001 } }, members)
    expect(result.ok).toBe(false)
  })

  it('reports how much is left or over', () => {
    expect(exactRemaining(5000, { alex: 2000, sam: 2500 })).toBe(500)
    expect(exactRemaining(5000, { alex: 2000, sam: 3001 })).toBe(-1)
    expect(exactRemaining(5000, { alex: 2000, sam: 3000 })).toBe(0)
  })

  it('rejects negative or fractional cents', () => {
    expect(computeShares(1000, { mode: 'exact', shares: { alex: 1100, sam: -100 } }, members).ok).toBe(false)
    expect(computeShares(1000, { mode: 'exact', shares: { alex: 999.5, sam: 0.5 } }, members).ok).toBe(false)
  })
})

describe('percent split', () => {
  it('splits 33.33 / 33.33 / 33.34', () => {
    const shares = sharesOf(
      computeShares(
        1000,
        { mode: 'percent', percents: { alex: 33.33, sam: 33.33, jo: 33.34 } },
        members,
      ),
    )
    expect(shares).toEqual({ alex: 333, sam: 333, jo: 334 })
    expect(sum(shares)).toBe(1000)
  })

  it('gives rounding leftovers to the largest remainders', () => {
    // $1.00 at 12.5 / 12.5 / 75: exact shares are 12.5, 12.5 and 75 cents.
    // Rounding down gives 12 + 12 + 75 = 99, so 1 cent is left over. Alex and
    // Sam tie on remainder, so it goes to Alex, who is first in the group.
    const shares = sharesOf(
      computeShares(
        100,
        { mode: 'percent', percents: { alex: 12.5, sam: 12.5, jo: 75 } },
        members,
      ),
    )
    expect(shares).toEqual({ alex: 13, sam: 12, jo: 75 })
  })

  it('prefers the biggest remainder over group order', () => {
    // $0.07 at 60 / 30 / 10: exact shares are 4.2, 2.1 and 0.7 cents.
    // Rounding down gives 4 + 2 + 0 = 6, so 1 cent is left over. Jo has the
    // biggest remainder (.7), so Jo gets it even though Jo is last.
    const shares = sharesOf(
      computeShares(7, { mode: 'percent', percents: { alex: 60, sam: 30, jo: 10 } }, members),
    )
    expect(shares).toEqual({ alex: 4, sam: 2, jo: 1 })
  })

  it('rejects percents that don’t add up to 100', () => {
    const result = computeShares(1000, { mode: 'percent', percents: { alex: 50, sam: 49.99 } }, members)
    expect(result.ok).toBe(false)
    expect(percentRemaining({ alex: 50, sam: 49.99 })).toBe(1)
    expect(percentRemaining({ alex: 50, sam: 50.5 })).toBe(-50)
  })

  it('rejects more than 2 decimals or values outside 0–100', () => {
    expect(percentToHundredths(33.333)).toBeNull()
    expect(percentToHundredths(-1)).toBeNull()
    expect(percentToHundredths(100.01)).toBeNull()
    expect(percentToHundredths(33.33)).toBe(3333)
    expect(percentToHundredths(0.07)).toBe(7)
  })

  it('always adds up to the total', () => {
    const percents = { alex: 33.33, sam: 16.67, jo: 41.11, kim: 8.89 }
    for (let total = 1; total <= 2000; total += 13) {
      const shares = sharesOf(computeShares(total, { mode: 'percent', percents }, members))
      expect(sum(shares)).toBe(total)
    }
  })
})

describe('percent input', () => {
  it('reads what people type in a percent box', () => {
    expect(parsePercentInput('33.33')).toBe(33.33)
    expect(parsePercentInput(' 25% ')).toBe(25)
    expect(parsePercentInput('100')).toBe(100)
    expect(parsePercentInput('')).toBe(0)
  })

  it('rejects percents over 100, negative, or with 3 decimals', () => {
    expect(parsePercentInput('100.01')).toBeNull()
    expect(parsePercentInput('-5')).toBeNull()
    expect(parsePercentInput('33.333')).toBeNull()
    expect(parsePercentInput('abc')).toBeNull()
  })

  it('formats hundredths of a percent for the counter', () => {
    expect(formatHundredths(10000)).toBe('100')
    expect(formatHundredths(1250)).toBe('12.5')
    expect(formatHundredths(3333)).toBe('33.33')
    expect(formatHundredths(7)).toBe('0.07')
    expect(formatHundredths(-50)).toBe('0.5')
  })
})

describe('any split', () => {
  it('rejects someone who isn’t in the group', () => {
    const result = computeShares(1000, { mode: 'equal', memberIds: ['alex', 'stranger'] }, members)
    expect(result.ok).toBe(false)
  })

  it('rejects a zero or fractional total', () => {
    expect(computeShares(0, { mode: 'equal', memberIds: ['alex'] }, members).ok).toBe(false)
    expect(computeShares(10.5, { mode: 'equal', memberIds: ['alex'] }, members).ok).toBe(false)
  })
})
