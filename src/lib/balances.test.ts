import { describe, expect, it } from 'vitest'
import { addExpense, addPayment, makeGroup, sumOf } from '../test/makeGroup.ts'
import { seededRandom } from '../test/seededRandom.ts'
import { computeBalances } from './balances.ts'

describe('computeBalances', () => {
  it('starts everyone at 0', () => {
    expect(computeBalances(makeGroup(['alex', 'sam']))).toEqual({ alex: 0, sam: 0 })
  })

  it('credits the payer and charges each share', () => {
    // Alex pays $30 for three: Alex gets back $20, Sam and Jo owe $10 each.
    const group = addExpense(makeGroup(['alex', 'sam', 'jo']), 'alex', 3000)
    expect(computeBalances(group)).toEqual({ alex: 2000, sam: -1000, jo: -1000 })
  })

  it('counts a payment for the sender and against the receiver', () => {
    let group = addExpense(makeGroup(['alex', 'sam']), 'alex', 4000)
    group = addPayment(group, 'sam', 'alex', 1500)
    // Sam owed $20 and paid $15 of it.
    expect(computeBalances(group)).toEqual({ alex: 500, sam: -500 })
  })

  it('credits a member who paid but isn’t in the split', () => {
    // Alex buys dinner for Sam and Jo only.
    const group = addExpense(makeGroup(['alex', 'sam', 'jo']), 'alex', 5000, {
      mode: 'equal',
      memberIds: ['sam', 'jo'],
    })
    expect(computeBalances(group)).toEqual({ alex: 5000, sam: -2500, jo: -2500 })
  })

  it('adds up to 0 after a mix of expenses and payments', () => {
    let group = makeGroup(['alex', 'sam', 'jo', 'kim'])
    group = addExpense(group, 'alex', 1000) // $10 four ways
    group = addExpense(group, 'sam', 1001, { mode: 'equal', memberIds: ['alex', 'sam', 'jo'] })
    group = addExpense(group, 'jo', 7777, { mode: 'exact', shares: { alex: 777, kim: 7000 } })
    group = addExpense(group, 'kim', 999, {
      mode: 'percent',
      percents: { alex: 33.33, sam: 33.33, jo: 33.34 },
    })
    group = addPayment(group, 'kim', 'jo', 2500)
    group = addPayment(group, 'alex', 'sam', 333)

    // Worked out by hand:
    //   $10.00 four ways: 250 each.        alex +750, sam −250, jo −250, kim −250
    //   $10.01 three ways: 334, 334, 333.  alex −334, sam +667, jo −333
    //   $77.77 exact: alex 777, kim 7000.  alex −777, jo +7777, kim −7000
    //   $9.99 percent: 333 each.           alex −333, sam −333, jo −333, kim +999
    //   Kim pays Jo $25.00.                kim +2500, jo −2500
    //   Alex pays Sam $3.33.               alex +333, sam −333
    const balances = computeBalances(group)
    expect(balances).toEqual({ alex: -361, sam: -249, jo: 4361, kim: -3751 })
    expect(sumOf(balances)).toBe(0)
  })

  it('always adds up to 0 across many random groups', () => {
    const random = seededRandom(42)
    const names = ['a', 'b', 'c', 'd', 'e', 'f']
    for (let round = 0; round < 200; round++) {
      let group = makeGroup(names.slice(0, 2 + Math.floor(random() * 5)))
      const ids = group.members.map((member) => member.id)
      const anyone = () => ids[Math.floor(random() * ids.length)] ?? 'a'
      for (let i = 0; i < 8; i++) {
        const amount = 1 + Math.floor(random() * 50_000)
        const included = ids.filter(() => random() < 0.7)
        group = addExpense(group, anyone(), amount, {
          mode: 'equal',
          memberIds: included.length > 0 ? included : ids,
        })
      }
      group = addPayment(group, anyone(), anyone(), 1 + Math.floor(random() * 10_000))
      expect(sumOf(computeBalances(group))).toBe(0)
    }
  })

  it('skips an expense or payment that names someone outside the group', () => {
    let group = makeGroup(['alex', 'sam'])
    group = addExpense(group, 'stranger', 1000)
    group = addExpense(group, 'alex', 1000, { mode: 'equal', memberIds: ['sam', 'stranger'] })
    group = addPayment(group, 'alex', 'stranger', 500)
    expect(computeBalances(group)).toEqual({ alex: 0, sam: 0 })
  })
})

