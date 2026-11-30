import { describe, expect, it } from 'vitest'
import { addExpense, addPayment, makeGroup } from '../test/makeGroup.ts'
import { backupFileName, describeData, exportJson, parseBackup } from './backup.ts'
import { emptyData } from './storage.ts'
import type { AppData } from './types.ts'

function sample(): AppData {
  let trip = makeGroup(['alex', 'sam', 'jo'])
  trip = addExpense(trip, 'alex', 3000)
  trip = addExpense(trip, 'sam', 999, {
    mode: 'percent',
    percents: { alex: 33.33, sam: 33.33, jo: 33.34 },
  })
  trip = addPayment(trip, 'jo', 'alex', 1000)
  const flat = { ...makeGroup(['kim', 'lee']), id: 'flat', name: 'Flat' }
  return { version: 1, groups: [trip, flat] }
}

describe('backup', () => {
  it('imports exactly what it exported', () => {
    const data = sample()
    expect(parseBackup(exportJson(data))).toEqual({ ok: true, data })
  })

  it('writes readable JSON', () => {
    expect(exportJson(emptyData())).toBe('{\n  "version": 1,\n  "groups": []\n}\n')
  })

  it('names the file with today’s date', () => {
    expect(backupFileName(new Date(2026, 10, 30, 9, 0))).toBe(
      'expense-splitter-backup-2026-11-30.json',
    )
  })

  it('rejects a file that isn’t JSON', () => {
    expect(parseBackup('hello')).toEqual({ ok: false, error: "That file isn't a JSON backup." })
  })

  it.each([
    ['some other JSON', '{"name": "my notes"}'],
    ['a newer version', '{"version": 2, "groups": []}'],
    ['money in dollars', exportJson(sample()).replace('"amountCents": 3000', '"amountCents": 30.5')],
    ['a split that doesn’t add up', exportJson(sample()).replace('"jo": 33.34', '"jo": 30')],
  ])('rejects %s, changing nothing', (_label, text) => {
    const result = parseBackup(text)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/Nothing was changed/)
  })

  it('describes the data for the confirm step', () => {
    expect(describeData(sample())).toBe('2 groups, 2 expenses, 1 payment')
    expect(describeData(emptyData())).toBe('0 groups, 0 expenses, 0 payments')
  })
})
