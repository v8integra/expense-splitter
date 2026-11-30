import { describe, expect, it } from 'vitest'
import { formatDate, isDate, todayString } from './dates.ts'

describe('dates', () => {
  it('accepts real dates only', () => {
    expect(isDate('2026-11-30')).toBe(true)
    expect(isDate('2028-02-29')).toBe(true)
    expect(isDate('2026-02-29')).toBe(false)
    expect(isDate('2026-13-01')).toBe(false)
    expect(isDate('2026-1-5')).toBe(false)
    expect(isDate('')).toBe(false)
  })

  it('gives today in local time', () => {
    // 11:30 pm local time on Nov 30 is still Nov 30, whatever UTC says.
    expect(todayString(new Date(2026, 10, 30, 23, 30))).toBe('2026-11-30')
    expect(todayString(new Date(2027, 0, 5, 0, 5))).toBe('2027-01-05')
  })

  it('formats dates for display without shifting the day', () => {
    expect(formatDate('2026-11-30')).toBe('Nov 30, 2026')
    expect(formatDate('2027-01-01')).toBe('Jan 1, 2027')
  })
})
