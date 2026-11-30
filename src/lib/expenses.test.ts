import { describe, expect, it } from 'vitest'
import { addExpense, addPayment, makeGroup } from '../test/makeGroup.ts'
import { checkExpenseDraft, createExpense, groupActivity, type ExpenseDraft } from './expenses.ts'
import type { Expense, Group } from './types.ts'

const group = makeGroup(['alex', 'sam', 'jo'])

function draft(changes: Partial<ExpenseDraft> = {}): ExpenseDraft {
  return {
    description: 'Groceries',
    amount: '10.00',
    date: '2026-11-30',
    paidBy: 'alex',
    split: { mode: 'equal', memberIds: ['alex', 'sam', 'jo'] },
    ...changes,
  }
}

describe('checkExpenseDraft', () => {
  it('turns a valid draft into an expense in cents', () => {
    const result = checkExpenseDraft(group, draft({ description: '  Groceries ', amount: '$10' }))
    expect(result).toEqual({
      ok: true,
      errors: {},
      input: {
        description: 'Groceries',
        amountCents: 1000,
        date: '2026-11-30',
        paidBy: 'alex',
        split: { mode: 'equal', memberIds: ['alex', 'sam', 'jo'] },
      },
    })
  })

  it('reports an error for each bad field', () => {
    const result = checkExpenseDraft(
      group,
      draft({
        description: ' ',
        amount: 'ten',
        date: '',
        paidBy: 'stranger',
        split: { mode: 'equal', memberIds: [] },
      }),
    )
    expect(result.ok).toBe(false)
    expect(Object.keys(result.errors).sort()).toEqual([
      'amount',
      'date',
      'description',
      'paidBy',
      'split',
    ])
  })

  it('rejects a description over 60 characters', () => {
    expect(checkExpenseDraft(group, draft({ description: 'x'.repeat(60) })).ok).toBe(true)
    expect(checkExpenseDraft(group, draft({ description: 'x'.repeat(61) })).errors.description)
      .toBeDefined()
  })

  it('passes the amount back even when another field is wrong', () => {
    const result = checkExpenseDraft(group, draft({ description: '' }))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.amountCents).toBe(1000)
  })

  it('rejects a split with someone outside the group', () => {
    const result = checkExpenseDraft(
      group,
      draft({ split: { mode: 'equal', memberIds: ['alex', 'stranger'] } }),
    )
    expect(result.errors.split).toBeDefined()
  })
})

describe('createExpense', () => {
  it('adds the expense with an id and a createdAt time', () => {
    const data = createExpense(
      { version: 1, groups: [group] },
      'group',
      {
        description: 'Groceries',
        amountCents: 1000,
        date: '2026-11-30',
        paidBy: 'alex',
        split: { mode: 'equal', memberIds: ['alex', 'sam'] },
      },
      () => 'expense-1',
      new Date('2026-11-30T15:00:00.000Z'),
    )
    expect(data.groups[0]?.expenses).toEqual([
      {
        id: 'expense-1',
        description: 'Groceries',
        amountCents: 1000,
        date: '2026-11-30',
        paidBy: 'alex',
        split: { mode: 'equal', memberIds: ['alex', 'sam'] },
        createdAt: '2026-11-30T15:00:00.000Z',
      },
    ])
  })
})

describe('groupActivity', () => {
  /** Adds an expense with its own date and createdAt. */
  function expense(g: Group, description: string, date: string, createdAt: string): Group {
    const next = addExpense(g, 'alex', 1000)
    const added = next.expenses.at(-1) as Expense
    const changed = { ...added, id: description, description, date, createdAt }
    return { ...next, expenses: [...next.expenses.slice(0, -1), changed] }
  }

  function labels(g: Group) {
    return groupActivity(g).map((item) =>
      item.kind === 'expense' ? item.expense.description : `payment ${item.payment.amountCents}`,
    )
  }

  it('lists the newest date first, whatever order things were added', () => {
    let g = makeGroup(['alex', 'sam'])
    g = expense(g, 'Tuesday', '2026-11-24', '2026-11-30T10:00:00.000Z')
    g = expense(g, 'Saturday', '2026-11-28', '2026-11-29T10:00:00.000Z')
    g = expense(g, 'Monday', '2026-11-23', '2026-11-30T11:00:00.000Z')
    expect(labels(g)).toEqual(['Saturday', 'Tuesday', 'Monday'])
  })

  it('on the same date, lists the most recently added first', () => {
    let g = makeGroup(['alex', 'sam'])
    g = expense(g, 'Breakfast', '2026-11-30', '2026-11-30T08:00:00.000Z')
    g = expense(g, 'Dinner', '2026-11-30', '2026-11-30T20:00:00.000Z')
    expect(labels(g)).toEqual(['Dinner', 'Breakfast'])
  })

  it('mixes in payments, above expenses on the same date', () => {
    let g = makeGroup(['alex', 'sam'])
    g = expense(g, 'Dinner', '2026-11-30', '2026-11-30T20:00:00.000Z')
    g = addPayment(g, 'sam', 'alex', 500) // dated 2026-11-30
    g = addPayment(g, 'sam', 'alex', 100) // also 2026-11-30, added later
    g = expense(g, 'Lunch', '2026-11-29', '2026-11-29T12:00:00.000Z')
    expect(labels(g)).toEqual(['payment 100', 'payment 500', 'Dinner', 'Lunch'])
  })
})
