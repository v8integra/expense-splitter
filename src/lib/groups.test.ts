import { describe, expect, it } from 'vitest'
import { addExpense, addPayment, makeGroup } from '../test/makeGroup.ts'
import {
  addMember,
  createGroup,
  deleteGroup,
  groupTotal,
  isInvolved,
  LIMITS,
  paymentsToSettle,
  removalBlocker,
  removeMember,
  renameGroup,
  renameMember,
  setCurrency,
  validateCurrency,
  validateGroupName,
  validateMemberName,
} from './groups.ts'
import { emptyData } from './storage.ts'
import type { AppData, Group } from './types.ts'

/** Ids "id-1", "id-2", … so results are predictable. */
function counter() {
  let next = 0
  return () => `id-${++next}`
}

function only(data: AppData): Group {
  const group = data.groups[0]
  if (!group) throw new Error('expected a group')
  return group
}

describe('validation', () => {
  it('checks group names', () => {
    expect(validateGroupName('Denver Ski Trip')).toBeNull()
    expect(validateGroupName('   ')).not.toBeNull()
    expect(validateGroupName('x'.repeat(40))).toBeNull()
    expect(validateGroupName('x'.repeat(41))).not.toBeNull()
  })

  it('checks member names, ignoring case and spaces when comparing', () => {
    expect(validateMemberName('Alex', ['Sam'])).toBeNull()
    expect(validateMemberName('', [])).not.toBeNull()
    expect(validateMemberName('x'.repeat(31), [])).not.toBeNull()
    expect(validateMemberName(' alex ', ['Alex'])).toBe(
      "There's already someone called alex in this group.",
    )
  })

  it('checks currency symbols', () => {
    expect(validateCurrency('€')).toBeNull()
    expect(validateCurrency('CHF')).toBeNull()
    expect(validateCurrency(' ')).not.toBeNull()
    expect(validateCurrency('DOLLAR')).not.toBeNull()
  })

  it('rejects currency symbols with digits, so an amount can’t become the symbol', () => {
    expect(validateCurrency('$1500')).toBe("A currency symbol can't contain numbers.")
    expect(validateCurrency('1')).not.toBeNull()
    expect(validateCurrency('US$2')).not.toBeNull()
    expect(validateCurrency('٣')).not.toBeNull() // an Arabic-Indic digit is still a digit
    expect(validateCurrency('kr.')).toBeNull()
    expect(validateCurrency('R$')).toBeNull()
    expect(validateCurrency('£')).toBeNull()
  })
})

describe('group updates', () => {
  it('creates a group with trimmed names and a $ currency', () => {
    const { data, group } = createGroup(
      emptyData(),
      { name: ' Denver Ski Trip ', memberNames: [' Alex', 'Sam '] },
      counter(),
      new Date('2026-11-30T12:00:00.000Z'),
    )
    expect(group).toEqual({
      id: 'id-3',
      name: 'Denver Ski Trip',
      currency: '$',
      members: [
        { id: 'id-1', name: 'Alex' },
        { id: 'id-2', name: 'Sam' },
      ],
      expenses: [],
      payments: [],
      createdAt: '2026-11-30T12:00:00.000Z',
    })
    expect(data.groups).toEqual([group])
  })

  it('renames, changes currency and deletes', () => {
    let data = createGroup(emptyData(), { name: 'Trip', memberNames: ['A', 'B'] }).data
    const id = only(data).id
    data = renameGroup(data, id, ' Lake House ')
    data = setCurrency(data, id, ' € ')
    expect(only(data).name).toBe('Lake House')
    expect(only(data).currency).toBe('€')
    expect(deleteGroup(data, id).groups).toEqual([])
  })

  it('doesn’t change the data it was given', () => {
    const before = createGroup(emptyData(), { name: 'Trip', memberNames: ['A', 'B'] }).data
    const copy = structuredClone(before)
    renameGroup(before, only(before).id, 'New name')
    addMember(before, only(before).id, 'C')
    expect(before).toEqual(copy)
  })
})

describe('member updates', () => {
  const start = () => ({ version: 1, groups: [makeGroup(['alex', 'sam', 'jo'])] }) as AppData

  it('adds and renames members', () => {
    let data = addMember(start(), 'group', ' Kim ', () => 'kim')
    data = renameMember(data, 'group', 'alex', 'Alexandra')
    expect(only(data).members.map((member) => member.name)).toEqual([
      'Alexandra',
      'sam',
      'jo',
      'Kim',
    ])
  })

  it('stops at 20 members', () => {
    const names = Array.from({ length: LIMITS.maxMembers }, (_, i) => `m${i}`)
    const data: AppData = { version: 1, groups: [makeGroup(names)] }
    expect(only(addMember(data, 'group', 'one too many')).members).toHaveLength(20)
  })

  it('removes a member who isn’t part of anything', () => {
    const data = removeMember(start(), 'group', 'jo')
    expect(only(data).members.map((member) => member.id)).toEqual(['alex', 'sam'])
  })
})

describe('removal rule', () => {
  it('allows removing someone with nothing to do with any expense or payment', () => {
    let group = makeGroup(['alex', 'sam', 'jo'])
    group = addExpense(group, 'alex', 1000, { mode: 'equal', memberIds: ['alex', 'sam'] })
    expect(removalBlocker(group, 'jo')).toBeNull()
  })

  it('blocks removing the payer', () => {
    let group = makeGroup(['alex', 'sam', 'jo'])
    group = addExpense(group, 'jo', 1000, { mode: 'equal', memberIds: ['alex', 'sam'] })
    expect(removalBlocker(group, 'jo')).toBe(
      "jo is part of an expense or payment, so they can't be removed.",
    )
  })

  it.each([
    ['an equal split', { mode: 'equal' as const, memberIds: ['alex', 'jo'] }],
    ['an exact split', { mode: 'exact' as const, shares: { alex: 500, jo: 500 } }],
    ['a percent split', { mode: 'percent' as const, percents: { alex: 50, jo: 50 } }],
  ])('blocks removing someone in %s', (_label, split) => {
    const group = addExpense(makeGroup(['alex', 'sam', 'jo']), 'alex', 1000, split)
    expect(isInvolved(group, 'jo')).toBe(true)
    expect(removalBlocker(group, 'jo')).not.toBeNull()
  })

  it('blocks removing someone who sent or received a payment', () => {
    const group = addPayment(makeGroup(['alex', 'sam', 'jo']), 'jo', 'alex', 500)
    expect(removalBlocker(group, 'jo')).not.toBeNull()
    expect(removalBlocker(group, 'alex')).not.toBeNull()
    expect(removalBlocker(group, 'sam')).toBeNull()
  })

  it('blocks going below 2 members', () => {
    expect(removalBlocker(makeGroup(['alex', 'sam']), 'sam')).toBe(
      "A group needs at least 2 people, so sam can't be removed.",
    )
    const data: AppData = { version: 1, groups: [makeGroup(['alex', 'sam'])] }
    expect(only(removeMember(data, 'group', 'sam')).members).toHaveLength(2)
  })

  it('leaves the data alone when removal is blocked', () => {
    const group = addPayment(makeGroup(['alex', 'sam', 'jo']), 'jo', 'alex', 500)
    const data: AppData = { version: 1, groups: [group] }
    expect(removeMember(data, 'group', 'jo')).toEqual(data)
  })
})

describe('group summaries', () => {
  it('totals the expenses, not the payments', () => {
    let group = makeGroup(['alex', 'sam'])
    group = addExpense(group, 'alex', 1250)
    group = addExpense(group, 'sam', 750)
    group = addPayment(group, 'sam', 'alex', 100)
    expect(groupTotal(group)).toBe(2000)
  })

  it('counts the payments needed to settle', () => {
    expect(paymentsToSettle(makeGroup(['alex', 'sam']))).toBe(0)
    let group = makeGroup(['alex', 'sam', 'jo', 'kim'])
    group = addExpense(group, 'alex', 4000)
    expect(paymentsToSettle(group)).toBe(3)
  })
})
