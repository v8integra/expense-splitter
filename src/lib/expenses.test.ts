import { describe, expect, it } from 'vitest'
import { addExpense, addPayment, makeGroup } from '../test/makeGroup.ts'
import {
  checkExpenseDraft,
  createExpense,
  deleteExpense,
  draftFromExpense,
  groupActivity,
  newSplitForm,
  updateExpense,
  type ExpenseDraft,
  type SplitForm,
} from './expenses.ts'
import type { AppData, Expense, Group } from './types.ts'

const group = makeGroup(['alex', 'sam', 'jo'])
const order = ['alex', 'sam', 'jo']

function draft(changes: Partial<ExpenseDraft> = {}): ExpenseDraft {
  return {
    description: 'Groceries',
    amount: '10.00',
    date: '2026-11-30',
    paidBy: 'alex',
    split: newSplitForm(order),
    ...changes,
  }
}

function split(changes: Partial<SplitForm>): SplitForm {
  return { ...newSplitForm(order), ...changes }
}

describe('checkExpenseDraft', () => {
  it('turns a valid draft into an expense in cents', () => {
    const result = checkExpenseDraft(group, draft({ description: '  Groceries ', amount: '$10' }))
    expect(result.input).toEqual({
      description: 'Groceries',
      amountCents: 1000,
      date: '2026-11-30',
      paidBy: 'alex',
      split: { mode: 'equal', memberIds: ['alex', 'sam', 'jo'] },
    })
    expect(result.errors).toEqual({})
    expect(result.preview).toEqual({ alex: 334, sam: 333, jo: 333 })
  })

  it('reports an error for each bad field', () => {
    const result = checkExpenseDraft(
      group,
      draft({
        description: ' ',
        amount: 'ten',
        date: '',
        paidBy: 'stranger',
        split: split({ memberIds: [] }),
      }),
    )
    expect(result.input).toBeNull()
    expect(Object.keys(result.errors).sort()).toEqual([
      'amount',
      'date',
      'description',
      'paidBy',
      'split',
    ])
  })

  it('rejects a description over 60 characters', () => {
    expect(checkExpenseDraft(group, draft({ description: 'x'.repeat(60) })).input).not.toBeNull()
    expect(
      checkExpenseDraft(group, draft({ description: 'x'.repeat(61) })).errors.description,
    ).toBeDefined()
  })

  it('passes the amount back even when another field is wrong', () => {
    const result = checkExpenseDraft(group, draft({ description: '' }))
    expect(result.input).toBeNull()
    expect(result.amountCents).toBe(1000)
  })

  it('rejects a split with someone outside the group', () => {
    const result = checkExpenseDraft(
      group,
      draft({ split: split({ memberIds: ['alex', 'stranger'] }) }),
    )
    expect(result.errors.split).toBeDefined()
  })
})

describe('exact split in the form', () => {
  const exact = (shares: Record<string, string>, amount = '50.00') =>
    checkExpenseDraft(group, draft({ amount, split: split({ mode: 'exact', exact: shares }) }))

  it('saves shares that match the total, leaving out people at 0', () => {
    const result = exact({ alex: '20', sam: '30.00', jo: '' })
    expect(result.remaining).toBe(0)
    expect(result.input?.split).toEqual({ mode: 'exact', shares: { alex: 2000, sam: 3000 } })
  })

  it('counts how much is left to assign', () => {
    const result = exact({ alex: '20', sam: '25' })
    expect(result.remaining).toBe(500)
    expect(result.input).toBeNull()
  })

  it('counts how much it is over', () => {
    const result = exact({ alex: '20', sam: '30.01' })
    expect(result.remaining).toBe(-1)
    expect(result.input).toBeNull()
  })

  it('marks a box that is not an amount', () => {
    const result = exact({ alex: '20', sam: 'thirty' })
    expect(result.shareErrors).toEqual({ sam: 'Enter an amount like 12.50.' })
    expect(result.input).toBeNull()
  })

  it('cannot count what is left until the amount is valid', () => {
    expect(exact({ alex: '20' }, '').remaining).toBeNull()
  })
})

describe('percent split in the form', () => {
  const percent = (percents: Record<string, string>, amount = '10.00') =>
    checkExpenseDraft(
      group,
      draft({ amount, split: split({ mode: 'percent', percent: percents }) }),
    )

  it('splits 33.33 / 33.33 / 33.34 and previews each share', () => {
    const result = percent({ alex: '33.33', sam: '33.33', jo: '33.34%' })
    expect(result.remaining).toBe(0)
    expect(result.preview).toEqual({ alex: 333, sam: 333, jo: 334 })
    expect(result.input?.split).toEqual({
      mode: 'percent',
      percents: { alex: 33.33, sam: 33.33, jo: 33.34 },
    })
  })

  it('counts the percent left in hundredths, even before the amount is typed', () => {
    expect(percent({ alex: '50', sam: '25' }, '').remaining).toBe(2500)
    expect(percent({ alex: '60', sam: '50' }).remaining).toBe(-1000)
  })

  it('marks a box with more than 2 decimals', () => {
    const result = percent({ alex: '33.333', sam: '66.667' })
    expect(Object.keys(result.shareErrors)).toEqual(['alex', 'sam'])
    expect(result.input).toBeNull()
  })
})

describe('editing and deleting', () => {
  const saved = (split: Expense['split']): Expense => ({
    id: 'e1',
    description: 'Cabin',
    amountCents: 123456,
    date: '2026-11-28',
    paidBy: 'sam',
    split,
    createdAt: '2026-11-28T10:00:00.000Z',
  })

  it.each<[string, Expense['split']]>([
    ['equal', { mode: 'equal', memberIds: ['alex', 'jo'] }],
    ['exact', { mode: 'exact', shares: { alex: 100000, jo: 23456 } }],
    ['percent', { mode: 'percent', percents: { alex: 12.5, sam: 87.5 } }],
  ])('fills the form from a saved %s expense and saves it back the same', (_mode, s) => {
    const expense = saved(s)
    const filled = draftFromExpense(expense, order)
    expect(filled.amount).toBe('1234.56')
    const { id: _id, createdAt: _createdAt, ...input } = expense
    expect(checkExpenseDraft(group, filled).input).toEqual(input)
  })

  it('updates an expense in place, keeping its id and createdAt', () => {
    const data: AppData = {
      version: 1,
      groups: [{ ...group, expenses: [saved({ mode: 'equal', memberIds: order })] }],
    }
    const next = updateExpense(data, 'group', 'e1', {
      description: 'Cabin deposit',
      amountCents: 50000,
      date: '2026-11-29',
      paidBy: 'alex',
      split: { mode: 'equal', memberIds: ['alex'] },
    })
    expect(next.groups[0]?.expenses).toEqual([
      {
        id: 'e1',
        description: 'Cabin deposit',
        amountCents: 50000,
        date: '2026-11-29',
        paidBy: 'alex',
        split: { mode: 'equal', memberIds: ['alex'] },
        createdAt: '2026-11-28T10:00:00.000Z',
      },
    ])
  })

  it('deletes only the chosen expense', () => {
    const other = { ...saved({ mode: 'equal', memberIds: order }), id: 'e2' }
    const data: AppData = {
      version: 1,
      groups: [{ ...group, expenses: [saved({ mode: 'equal', memberIds: order }), other] }],
    }
    expect(deleteExpense(data, 'group', 'e1').groups[0]?.expenses).toEqual([other])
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
