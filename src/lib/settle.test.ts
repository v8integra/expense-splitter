import { describe, expect, it } from 'vitest'
import { addExpense, addPayment, makeGroup } from '../test/makeGroup.ts'
import { seededRandom } from '../test/seededRandom.ts'
import { computeBalances } from './balances.ts'
import { settleUp, type SuggestedPayment } from './settle.ts'
import type { Group } from './types.ts'

const order = (group: Group) => group.members.map((member) => member.id)

/** Records every suggested payment in the group, like "Mark as paid" will. */
function recordAll(group: Group, payments: SuggestedPayment[]): Group {
  return payments.reduce(
    (current, payment) => addPayment(current, payment.from, payment.to, payment.amountCents),
    group,
  )
}

describe('settleUp', () => {
  it('settles 2 people with one payment', () => {
    const group = addExpense(makeGroup(['alex', 'sam']), 'alex', 4250 * 2)
    expect(settleUp(computeBalances(group), order(group))).toEqual([
      { from: 'sam', to: 'alex', amountCents: 4250 },
    ])
  })

  it('settles 4 people where one person paid everything', () => {
    let group = makeGroup(['alex', 'sam', 'jo', 'kim'])
    group = addExpense(group, 'alex', 4000)
    group = addExpense(group, 'alex', 2000)
    // Alex is owed $45.00; everyone else owes $15.00 and pays Alex, in group order.
    expect(settleUp(computeBalances(group), order(group))).toEqual([
      { from: 'sam', to: 'alex', amountCents: 1500 },
      { from: 'jo', to: 'alex', amountCents: 1500 },
      { from: 'kim', to: 'alex', amountCents: 1500 },
    ])
  })

  it('suggests nothing when everyone is already even', () => {
    let group = makeGroup(['alex', 'sam', 'jo'])
    group = addExpense(group, 'alex', 3000)
    group = addExpense(group, 'sam', 3000)
    group = addExpense(group, 'jo', 3000)
    expect(settleUp(computeBalances(group), order(group))).toEqual([])
    expect(settleUp(computeBalances(makeGroup(['alex', 'sam'])), ['alex', 'sam'])).toEqual([])
  })

  it('matches the biggest debt with the biggest credit first', () => {
    const balances = { alex: 1000, sam: -300, jo: -700, kim: 0 }
    expect(settleUp(balances, ['alex', 'sam', 'jo', 'kim'])).toEqual([
      { from: 'jo', to: 'alex', amountCents: 700 },
      { from: 'sam', to: 'alex', amountCents: 300 },
    ])
  })

  it('pays the smaller of the two amounts and carries on', () => {
    // Jo owes $9; Alex is owed $5 and Sam $4.
    const balances = { alex: 500, sam: 400, jo: -900 }
    expect(settleUp(balances, ['alex', 'sam', 'jo'])).toEqual([
      { from: 'jo', to: 'alex', amountCents: 500 },
      { from: 'jo', to: 'sam', amountCents: 400 },
    ])
  })

  it('breaks ties by member order, whatever order the balances are in', () => {
    const balances = { kim: -500, jo: 500, sam: -500, alex: 500 }
    expect(settleUp(balances, ['alex', 'sam', 'jo', 'kim'])).toEqual([
      { from: 'sam', to: 'alex', amountCents: 500 },
      { from: 'kim', to: 'jo', amountCents: 500 },
    ])
  })

  it('never lists a member who is already at 0', () => {
    const balances = { alex: 0, sam: 250, jo: 0, kim: -250 }
    const payments = settleUp(balances, ['alex', 'sam', 'jo', 'kim'])
    expect(payments).toEqual([{ from: 'kim', to: 'sam', amountCents: 250 }])
  })

  it('brings every balance to 0 when the suggestions are recorded', () => {
    let group = makeGroup(['alex', 'sam', 'jo', 'kim', 'lee'])
    group = addExpense(group, 'alex', 12345)
    group = addExpense(group, 'sam', 6789, { mode: 'equal', memberIds: ['jo', 'kim'] })
    group = addExpense(group, 'jo', 1000, {
      mode: 'percent',
      percents: { alex: 33.33, sam: 33.33, lee: 33.34 },
    })
    group = addPayment(group, 'lee', 'alex', 1000)

    const payments = settleUp(computeBalances(group), order(group))
    expect(payments.length).toBeGreaterThan(0)
    const settled = computeBalances(recordAll(group, payments))
    expect(Object.values(settled).every((cents) => cents === 0)).toBe(true)
    expect(settleUp(settled, order(group))).toEqual([])
  })

  it('always settles random groups in at most (members − 1) positive payments', () => {
    const random = seededRandom(7)
    const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
    for (let round = 0; round < 200; round++) {
      let group = makeGroup(names.slice(0, 2 + Math.floor(random() * 7)))
      const ids = order(group)
      const anyone = () => ids[Math.floor(random() * ids.length)] ?? 'a'
      for (let i = 0; i < 10; i++) {
        group = addExpense(group, anyone(), 1 + Math.floor(random() * 30_000))
      }

      const payments = settleUp(computeBalances(group), ids)
      expect(payments.length).toBeLessThanOrEqual(ids.length - 1)
      for (const payment of payments) {
        expect(payment.amountCents).toBeGreaterThan(0)
        expect(payment.from).not.toBe(payment.to)
      }
      const settled = computeBalances(recordAll(group, payments))
      expect(Object.values(settled).every((cents) => cents === 0)).toBe(true)
    }
  })
})
