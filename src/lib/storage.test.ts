import { beforeEach, describe, expect, it } from 'vitest'
import { addExpense, addPayment, makeGroup } from '../test/makeGroup.ts'
import { emptyData, loadData, parseAppData, saveData, STORAGE_KEY } from './storage.ts'
import type { AppData } from './types.ts'

/** A storage whose reads and writes can be made to fail, like a locked-down browser. */
class FakeStorage implements Storage {
  private items = new Map<string, string>()
  failReads = false
  failWrites = false

  get length() {
    return this.items.size
  }
  clear() {
    this.items.clear()
  }
  getItem(key: string) {
    if (this.failReads) throw new Error('SecurityError')
    return this.items.get(key) ?? null
  }
  key(index: number) {
    return [...this.items.keys()][index] ?? null
  }
  removeItem(key: string) {
    this.items.delete(key)
  }
  setItem(key: string, value: string) {
    if (this.failWrites) throw new Error('QuotaExceededError')
    this.items.set(key, value)
  }
}

/** A trip with every kind of split and a payment. */
function sampleData(): AppData {
  let group = makeGroup(['alex', 'sam', 'jo'])
  group = addExpense(group, 'alex', 3000)
  group = addExpense(group, 'sam', 1000, { mode: 'exact', shares: { alex: 400, jo: 600 } })
  group = addExpense(group, 'jo', 999, {
    mode: 'percent',
    percents: { alex: 33.33, sam: 33.33, jo: 33.34 },
  })
  group = addPayment(group, 'sam', 'alex', 500)
  return { version: 1, groups: [group, { ...makeGroup([]), id: 'empty-group' }] }
}

/** Saves raw JSON-able data straight into storage, skipping saveData. */
function store(storage: Storage, value: unknown) {
  storage.setItem(STORAGE_KEY, JSON.stringify(value))
}

/** Sample data with one change made to its first group. */
function withFirstGroup(change: (group: Record<string, unknown>) => void): unknown {
  const data = JSON.parse(JSON.stringify(sampleData())) as { groups: Record<string, unknown>[] }
  const first = data.groups[0]
  if (!first) throw new Error('sample data has no groups')
  change(first)
  return data
}

describe('storage', () => {
  let storage: FakeStorage

  beforeEach(() => {
    storage = new FakeStorage()
  })

  it('starts empty when nothing is saved yet', () => {
    expect(loadData(storage)).toEqual({ status: 'empty', data: emptyData() })
  })

  it('loads exactly what was saved, under expense-splitter:v1', () => {
    const data = sampleData()
    expect(saveData(data, storage)).toBe(true)
    expect(storage.getItem('expense-splitter:v1')).not.toBeNull()
    expect(loadData(storage)).toEqual({ status: 'ok', data })
  })

  it('starts fresh when the saved text isn’t JSON', () => {
    storage.setItem(STORAGE_KEY, '{"version":1,"groups":[')
    expect(loadData(storage)).toEqual({ status: 'broken', data: emptyData() })
  })

  it('leaves broken data in place until the next save', () => {
    storage.setItem(STORAGE_KEY, 'not json')
    loadData(storage)
    expect(storage.getItem(STORAGE_KEY)).toBe('not json')
  })

  it('starts fresh when storage is blocked', () => {
    storage.failReads = true
    expect(loadData(storage)).toEqual({ status: 'unavailable', data: emptyData() })
  })

  it('reports a failed save instead of throwing', () => {
    storage.failWrites = true
    expect(saveData(sampleData(), storage)).toBe(false)
  })

  it('works with the browser’s real localStorage', () => {
    localStorage.clear()
    const data = sampleData()
    expect(saveData(data)).toBe(true)
    expect(loadData()).toEqual({ status: 'ok', data })
    localStorage.clear()
  })

  it.each<[string, unknown]>([
    ['null', null],
    ['an array', []],
    ['a different version', { version: 2, groups: [] }],
    ['groups that aren’t a list', { version: 1, groups: {} }],
    ['a group with no name', withFirstGroup((g) => (g.name = '  '))],
    ['a group with no members list', withFirstGroup((g) => delete g.members)],
    ['two members with the same id', withFirstGroup((g) => {
      g.members = [{ id: 'alex', name: 'Alex' }, { id: 'alex', name: 'Alex 2' }]
    })],
    ['an amount in dollars, not cents', withFirstGroup((g) => {
      (g.expenses as Record<string, unknown>[])[0]!.amountCents = 30.5
    })],
    ['a zero amount', withFirstGroup((g) => {
      (g.expenses as Record<string, unknown>[])[0]!.amountCents = 0
    })],
    ['an amount saved as text', withFirstGroup((g) => {
      (g.expenses as Record<string, unknown>[])[0]!.amountCents = '3000'
    })],
    ['a date that doesn’t exist', withFirstGroup((g) => {
      (g.expenses as Record<string, unknown>[])[0]!.date = '2026-02-30'
    })],
    ['a payer who isn’t a member', withFirstGroup((g) => {
      (g.expenses as Record<string, unknown>[])[0]!.paidBy = 'stranger'
    })],
    ['an exact split that doesn’t add up', withFirstGroup((g) => {
      (g.expenses as Record<string, unknown>[])[1]!.split = {
        mode: 'exact',
        shares: { alex: 400, jo: 599 },
      }
    })],
    ['percents that don’t add up to 100', withFirstGroup((g) => {
      (g.expenses as Record<string, unknown>[])[2]!.split = {
        mode: 'percent',
        percents: { alex: 50, sam: 49 },
      }
    })],
    ['an unknown split mode', withFirstGroup((g) => {
      (g.expenses as Record<string, unknown>[])[0]!.split = { mode: 'shares', weights: {} }
    })],
    ['a payment to someone outside the group', withFirstGroup((g) => {
      (g.payments as Record<string, unknown>[])[0]!.to = 'stranger'
    })],
    ['a payment in dollars, not cents', withFirstGroup((g) => {
      (g.payments as Record<string, unknown>[])[0]!.amountCents = 5.25
    })],
    ['a payment to yourself', withFirstGroup((g) => {
      (g.payments as Record<string, unknown>[])[0]!.to = 'sam'
    })],
  ])('starts fresh when the data has %s', (_label, value) => {
    store(storage, value)
    expect(loadData(storage)).toEqual({ status: 'broken', data: emptyData() })
  })

  it('drops fields it doesn’t know about', () => {
    const value = withFirstGroup((g) => {
      g.secret = 'extra'
      ;(g.members as Record<string, unknown>[])[0]!.nickname = 'Al'
    })
    expect(parseAppData(value)).toEqual(sampleData())
  })

  it('accepts what the app itself saves, including a group with no members yet', () => {
    const data = sampleData()
    expect(parseAppData(JSON.parse(JSON.stringify(data)))).toEqual(data)
  })
})
