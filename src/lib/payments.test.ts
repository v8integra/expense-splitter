import { describe, expect, it } from 'vitest'
import { addExpense, makeGroup } from '../test/makeGroup.ts'
import { computeBalances, describeBalance } from './balances.ts'
import { deletePayment, recordPayment } from './payments.ts'
import { settleUp } from './settle.ts'
import type { AppData } from './types.ts'

function tripData(): AppData {
  let group = makeGroup(['alex', 'sam', 'jo', 'kim'])
  group = addExpense(group, 'alex', 12345)
  group = addExpense(group, 'sam', 6789, { mode: 'equal', memberIds: ['jo', 'kim'] })
  group = addExpense(group, 'jo', 1000, {
    mode: 'percent',
    percents: { alex: 33.33, sam: 33.33, kim: 33.34 },
  })
  return { version: 1, groups: [group] }
}

function only(data: AppData) {
  const group = data.groups[0]
  if (!group) throw new Error('expected a group')
  return group
}

describe('recordPayment', () => {
  it('adds the payment with an id', () => {
    const data = recordPayment(
      tripData(),
      'group',
      { from: 'sam', to: 'alex', amountCents: 4250, date: '2026-11-30' },
      () => 'p1',
    )
    expect(only(data).payments).toEqual([
      { id: 'p1', from: 'sam', to: 'alex', amountCents: 4250, date: '2026-11-30' },
    ])
  })

  it('brings every balance to 0 when each suggested payment is marked as paid', () => {
    let data = tripData()
    const order = only(data).members.map((member) => member.id)
    const suggested = settleUp(computeBalances(only(data)), order)
    expect(suggested.length).toBeGreaterThan(0)

    for (const payment of suggested) {
      data = recordPayment(data, 'group', { ...payment, date: '2026-11-30' })
    }
    expect(Object.values(computeBalances(only(data)))).toEqual([0, 0, 0, 0])
    expect(settleUp(computeBalances(only(data)), order)).toEqual([])
  })

  it('updates the suggestions after paying just one', () => {
    let data = tripData()
    const order = only(data).members.map((member) => member.id)
    const [first, ...rest] = settleUp(computeBalances(only(data)), order)
    if (!first) throw new Error('expected a suggestion')

    data = recordPayment(data, 'group', { ...first, date: '2026-11-30' })
    expect(settleUp(computeBalances(only(data)), order)).toEqual(rest)
  })
})

describe('deletePayment', () => {
  it('removes the payment and puts the balance back', () => {
    const before = tripData()
    const paid = recordPayment(
      before,
      'group',
      { from: 'sam', to: 'alex', amountCents: 500, date: '2026-11-30' },
      () => 'p1',
    )
    const after = deletePayment(paid, 'group', 'p1')
    expect(only(after).payments).toEqual([])
    expect(computeBalances(only(after))).toEqual(computeBalances(only(before)))
  })
})

describe('describeBalance', () => {
  it('says the balance in words', () => {
    expect(describeBalance(2000, '$')).toEqual({ status: 'getsBack', text: 'gets back $20.00' })
    expect(describeBalance(-1000, '$')).toEqual({ status: 'owes', text: 'owes $10.00' })
    expect(describeBalance(0, '€')).toEqual({ status: 'settled', text: 'Settled' })
  })
})
