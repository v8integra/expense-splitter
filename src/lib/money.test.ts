import { describe, expect, it } from 'vitest'
import { centsToInput, formatAmount, parseAmount, parseShareAmount } from './money.ts'

describe('parseShareAmount', () => {
  it('treats a blank box and zero as 0 cents', () => {
    expect(parseShareAmount('')).toBe(0)
    expect(parseShareAmount('   ')).toBe(0)
    expect(parseShareAmount('0')).toBe(0)
    expect(parseShareAmount('0.00')).toBe(0)
  })

  it('parses amounts like parseAmount does', () => {
    expect(parseShareAmount('12.5')).toBe(1250)
    expect(parseShareAmount('$1,234.56')).toBe(123456)
  })

  it('rejects anything that isn’t an amount', () => {
    expect(parseShareAmount('-1')).toBeNull()
    expect(parseShareAmount('1.234')).toBeNull()
    expect(parseShareAmount('abc')).toBeNull()
  })
})

describe('centsToInput', () => {
  it('writes cents as plain text that parses back the same', () => {
    expect(centsToInput(123456)).toBe('1234.56')
    expect(centsToInput(5)).toBe('0.05')
    expect(centsToInput(0)).toBe('0.00')
    for (const cents of [1, 99, 100, 1250, 987654321]) {
      expect(parseShareAmount(centsToInput(cents))).toBe(cents)
    }
  })
})

describe('parseAmount', () => {
  it.each([
    ['12', 1200],
    ['12.5', 1250],
    ['12.50', 1250],
    ['$12.50', 1250],
    ['1,234.56', 123456],
    ['$1,234,567', 123456700],
    ['0.01', 1],
    ['0.29', 29],
    ['  7.05  ', 705],
  ])('parses %j as %i cents', (input, cents) => {
    expect(parseAmount(input)).toBe(cents)
  })

  it.each([
    ['-5'],
    ['-$5.00'],
    ['0'],
    ['0.00'],
    ['$0'],
    ['12.345'],
    ['abc'],
    ['12abc'],
    [''],
    ['   '],
    ['$'],
    ['12.'],
    ['1,23.45'],
    ['12,34'],
    ['1.2.3'],
    ['1e3'],
    ['99999999999999999999'],
  ])('rejects %j', (input) => {
    expect(parseAmount(input)).toBeNull()
  })
})

describe('formatAmount', () => {
  it.each([
    [1250, '$', '$12.50'],
    [1, '$', '$0.01'],
    [0, '$', '$0.00'],
    [123456, '$', '$1,234.56'],
    [100000000, '€', '€1,000,000.00'],
    [-1250, '$', '-$12.50'],
  ])('formats %i with %j as %j', (cents, currency, text) => {
    expect(formatAmount(cents, currency)).toBe(text)
  })

  it('round-trips with parseAmount', () => {
    for (const cents of [1, 99, 100, 1250, 123456, 987654321]) {
      expect(parseAmount(formatAmount(cents, '$'))).toBe(cents)
    }
  })
})
